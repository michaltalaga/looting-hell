import { Mesh, Quaternion, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, AnimationGroup, InstantiatedEntries, Material, Node, Scene, TransformNode } from "@babylonjs/core";
import { fittingOf } from "../../src/presentation/battle/babylon/fitting.ts";
import type { Attachment, Figure, FigureMove } from "./figure.ts";
import { loadingOf } from "./loading.ts";
import { extraOf, meshesOf, nodesByName, putInside } from "./modelParts.ts";
import type { ModelShelf } from "./modelShelf.ts";
import { paint } from "./paint.ts";
import { animationsOf, unveil } from "./shownFigure.ts";
import type { PartOfFace, Shown } from "./shownFigure.ts";
import type { StageDress, StageLook } from "./stageLook.ts";

/** A mesh joined of several pieces says in its glTF extras which triangles are whose: each piece's name with how many are its, in their order. */
const PIECES_EXTRA = "pieces";

/** A thing that hangs from a figure's bone: what was asked for, its copy, and the node that places it. */
interface Held {
  readonly asked: Attachment;
  readonly model: InstantiatedEntries;
  readonly holder: TransformNode;
}

/** Puts a figure together from its models: dressed in the stage's look, with what it wears and holds at its bones, and the moves it can make. */
export class FigureBuilder {
  private readonly shelf: ModelShelf;
  private readonly look: StageLook;
  private readonly scene: Scene;

  constructor(shelf: ModelShelf, look: StageLook, scene: Scene) {
    this.shelf = shelf;
    this.look = look;
    this.scene = scene;
  }

  /** The figure, out of sight; null where the model it stands on can't be read. */
  async build(figure: Figure, problems: string[]): Promise<Shown | null> {
    const body = await this.shelf.copyOf(figure.model, problems);
    if (!body) return null;
    // Out of sight until all of it is there, with what stood on the stage before still shown.
    unveil({ entries: [body] }, false);
    // The figure's own bones, found before anything is put on it: what it wears has bones of the same names.
    const bones = nodesByName(body);
    const materials: Material[] = [];
    const { scenery } = figure;
    const dress = scenery === undefined ? (mesh: Mesh) => this.look.body(mesh) : (mesh: Mesh) => this.look.scenery(mesh, scenery);
    paint(body, figure, materials, dress);
    const worker = figure.worked ? { mesh: meshesOf([body])[0] as Mesh, before: await this.stoodBefore(figure, body, materials, dress, problems) } : null;
    const surfaces = this.surfacesOf(figure, body.rootNodes[0] as TransformNode);
    const entries = [body];
    const parts = new Map<AbstractMesh, PartOfFace>();
    const isPart = (model: InstantiatedEntries, part: string | undefined) => part !== undefined && meshesOf([model]).forEach((mesh) => parts.set(mesh, () => part));
    isPart(body, figure.part);
    const { pieces } = figure;
    if (pieces) { for (const mesh of meshesOf([body])) parts.set(mesh, partsByPiece(mesh, pieces)); }
    for (const piece of figure.worn ?? []) {
      const made = await this.shelf.copyOf(piece.model, problems);
      if (!made) continue;
      paint(made, { ...figure, show: undefined, tints: piece.tints }, materials, dress);
      isPart(made, piece.part);
      follow(made, body, bones);
      entries.push(made);
    }
    const held = await this.held(figure, body, problems);
    for (const { model, asked } of held) isPart(model, asked.part);
    const [skeleton] = body.skeletons;
    // Whatever it wears lies under it too; what it holds may hang into the ground.
    const dressed = meshesOf(entries).filter((mesh) => mesh.isEnabled(false));
    const fit = skeleton ? fittingOf(skeleton, dressed) : null;
    const [weapon, shot] = [held.find(({ asked }) => !asked.loaded), held.find(({ asked }) => asked.loaded)];
    const load = weapon && shot ? loadingOf(weapon.holder, shot.holder) : null;
    const attached = held.map(({ model }) => model);
    const inFocus = held.filter(({ asked }) => asked.inFocus).map(({ model }) => model);
    entries.push(...attached);
    const made = { entries, clips: await this.shelf.clipsOf(figure.model, bones, problems) };
    const clips = animationsOf(made);
    return { attached, inFocus, parts, fit, load, surfaces, ...made, moves: movesOf(figure, clips), worked: figure.worked ?? [], worker, materials, label: figure.label, forScale: figure.forScale === true, lostEyes: figure.lostEyes ?? [], top: Vector3.Zero() };
  }

  /** What a figure holds, each thing at its bone. */
  private async held(figure: Figure, body: InstantiatedEntries, problems: string[]): Promise<readonly Held[]> {
    const held: Held[] = [];
    for (const asked of figure.attached ?? []) {
      const bone = body.skeletons[0]?.bones.find((candidate) => candidate.name === asked.bone)?.getTransformNode();
      if (!bone) {
        problems.push(`${figure.model} has no bone ${asked.bone}`);
        continue;
      }
      const model = await this.shelf.copyOf(asked.model, problems);
      const holder = model?.rootNodes[0] as TransformNode | undefined;
      if (!model || !holder) continue;
      for (const mesh of meshesOf([model])) this.look.held(mesh as Mesh);
      putInside(holder, bone);
      const [x, y, z] = asked.offset ?? [0, 0, 0];
      const [turnX, turnY, turnZ] = (asked.turn ?? [0, 0, 0]).map((degrees) => (degrees * Math.PI) / 180);
      holder.position = new Vector3(x, y, z);
      holder.rotationQuaternion = Quaternion.FromEulerAngles(turnX ?? 0, turnY ?? 0, turnZ ?? 0);
      held.push({ asked, model, holder });
    }
    return held;
  }

  /** What stood in a figure's place before it, there in its model but out of sight. */
  private async stoodBefore(figure: Figure, body: InstantiatedEntries, materials: Material[], dress: StageDress["body"], problems: string[]): Promise<Mesh | null> {
    const before = figure.before === undefined ? null : await this.shelf.copyOf(figure.before, problems);
    if (!before) return null;
    paint(before, figure, materials, dress);
    const [root, holder] = [before.rootNodes[0], body.rootNodes[0]] as [TransformNode, TransformNode];
    const [mesh] = meshesOf([before]) as Mesh[];
    putInside(root, holder);
    mesh?.setEnabled(false);
    return mesh ?? null;
  }

  /** What is drawn by code in a figure, put in its model, in the look's materials. */
  private surfacesOf({ surfaces = [] }: Figure, root: TransformNode): readonly Mesh[] {
    return surfaces.map((surface) => {
      const mesh = new Mesh(surface.material, this.scene);
      surface.applyTo(mesh);
      mesh.material = this.look.surface(surface.material);
      mesh.receiveShadows = true;
      mesh.parent = root;
      return mesh;
    });
  }
}

/** Makes a model skinned to the same skeleton move with a figure: each of its bones goes where the figure's of the same name does. */
function follow(worn: InstantiatedEntries, body: InstantiatedEntries, bones: ReadonlyMap<string, Node>): void {
  for (const bone of worn.skeletons.flatMap((skeleton) => skeleton.bones)) {
    const followed = bones.get(bone.name);
    if (followed) bone.linkTransformNode(followed as TransformNode);
  }
  const [root, holder] = [worn.rootNodes[0], body.rootNodes[0]] as (TransformNode | undefined)[];
  if (root && holder) putInside(root, holder);
}

/** What each triangle of a mesh joined of pieces is, by what its pieces are. */
function partsByPiece(mesh: AbstractMesh, parts: Readonly<Record<string, string | undefined>>): PartOfFace {
  const said = extraOf(mesh, PIECES_EXTRA);
  const pieces = Array.isArray(said) ? (said as readonly (readonly [string, number])[]) : [];
  let end = 0;
  const ends = pieces.map(([name, triangles]) => ({ name, end: end += triangles }));
  return (face) => {
    const piece = ends.find((candidate) => face < candidate.end);
    return piece && parts[piece.name];
  };
}

/** The moves a figure can make with these clips: those it is shown making, or, where it says none that it can, one for each clip. */
function movesOf(figure: Figure, clips: readonly AnimationGroup[]): readonly FigureMove[] {
  const names = [...new Set(clips.map((clip) => clip.name))];
  const asked = (figure.moves ?? []).filter((move) => names.includes(move.clip));
  return asked.length > 0 ? asked : names.map((name) => ({ id: name, label: worded(name), clip: name }));
}

/** A clip's name as words: "get-up" as "Get up". */
function worded(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1).replaceAll("-", " ");
}
