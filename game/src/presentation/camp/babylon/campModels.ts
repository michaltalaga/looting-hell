import type { AbstractMesh, AssetContainer, Scene } from "@babylonjs/core";
import { Mesh, TransformNode } from "@babylonjs/core";
import { engineMatrix } from "../../battle/babylon/engineSpace";
import { modelAtAll } from "../../battle/babylon/manyPlaces";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { Line } from "../../battle/room/lines";
import { distanceTo } from "../../battle/room/lines";
import type { Room } from "../../battle/room/room";
import { roomOfFaces } from "../../battle/room/room";
import { Matrix, spotIn, spotsIn } from "../../space/matrix";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import type { GroundPoint, Standing } from "../road/ground";
import type { CampDress } from "./campDrawing";
import { furthestOut } from "./outline";
import type { Fit } from "./stands";

/** How far a thing sinks into the ground, in metres, so that no edge of it hangs over a slope: a model has no face at this height, as that would lie level with the ground and flicker through it. */
export const SUNK = 0.04;

/** Whatever of a thing lies no higher over the ground than this, in metres, is stepped over: a threshold, trodden straw. */
const STEPPED_OVER = 0.12;
/** Whatever of it lies all higher than this is over everybody's head, whatever they hold up, in metres. */
const OVER_HEADS = 4;

/** A thing to put in the camp: which model, where, how high the ground is there, and how many times its size. */
export interface Thing extends Standing {
  readonly model: string;
  readonly height: number;
  readonly scale?: number;
  /** The room it is to fill where it stands, whatever its own size: it is as large as goes in there. */
  readonly fits?: Fit;
  /** Where people come near it, as a line and how far from that, in metres, for a thing so large that they never see most of it from nearby; all round it when left out. */
  readonly passed?: Line & { readonly clear: number };
}

/** Many things of one model. */
export interface Things {
  readonly model: string;
  readonly at: readonly Omit<Thing, "model">[];
}

/** One of many things of a model: where it stands, and its points furthest out, in the world, found once they are asked for. */
interface Copy {
  readonly at: Matrix;
  outline: readonly Vector3[] | null;
}

/** A thing in the camp, or many of one model, by what it was asked for as. */
interface Placed {
  readonly key: string;
  readonly node: TransformNode;
  /** Each of many; none for one thing, whose node stands where it does. */
  readonly copies: readonly Copy[];
  /** Its highest point, in the world: the ground until its model has loaded. */
  top: number;
  /** Its points furthest out, in the world, or as their model has them for many, found once they are asked for. */
  outline: readonly Vector3[] | null;
  /** Where people come near it, for a thing far larger than that. */
  readonly passed: Thing["passed"];
  /** The room it takes, in pieces so large, found once it is asked for. */
  readonly rooms: Map<string, Room>;
}

/** What stands still in the camp: buildings, scenery, beds. A model loads once however many times it is put down. */
export class CampModels {
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly dress: Pick<CampDress, "still">;
  private readonly changed: () => void;
  private readonly underfoot: (at: GroundPoint) => number;
  private readonly things = new Map<string, Placed>();
  private readonly meshes = new Map<Placed, readonly AbstractMesh[]>();
  private readonly loads = new Set<Promise<void>>();

  /** `changed`: called whenever what stands in the camp has changed. `underfoot`: how high the ground is that people walk on by a thing, a bridge's deck too. */
  constructor(scene: Scene, library: ModelLibrary, dress: Pick<CampDress, "still">, changed: () => void, underfoot: (at: GroundPoint) => number) {
    this.scene = scene;
    this.library = library;
    this.dress = dress;
    this.changed = changed;
    this.underfoot = underfoot;
  }

  /** Puts a thing down under this name, in place of what stood there; the same thing again changes nothing. */
  place(name: string, thing: Thing): void {
    this.put(name, thing, thing.model, (placed, model) => {
      const { rootNodes, animationGroups } = model.instantiateModelsToScene((part) => part, false, { doNotInstantiate: true });
      for (const group of animationGroups) group.dispose();
      for (const root of rootNodes) root.parent = placed.node;
      const scale = thing.fits ? scaleFor(thing.fits, sizeOf(placed.node)) : thing.scale;
      engineMatrix(placeMatrix({ ...thing, scale })).decomposeToTransformNode(placed.node);
      const meshes = placed.node.getChildMeshes();
      for (const mesh of meshes) {
        mesh.isPickable = false;
        mesh.freezeWorldMatrix();
        if (mesh.getTotalVertices() > 0) this.dress.still(mesh as Mesh);
      }
      return meshes;
    });
  }

  /** Puts down many things of one model under this name, drawn in one go however many they are, in place of what stood there. */
  placeAll(name: string, things: Things): void {
    if (things.at.length === 0) return this.remove(name);
    this.put(name, things, things.model, (placed, model) => {
      const { root, meshes } = modelAtAll(model, name, placed.copies.map(({ at }) => at), (mesh) => this.dress.still(mesh));
      if (root) root.parent = placed.node;
      for (const mesh of meshes) mesh.freezeWorldMatrix();
      return meshes;
    });
  }

  /** Whether a thing that is put down is to be seen: it may stand ready long before it is. */
  show(name: string, isSeen: boolean): void {
    const placed = this.things.get(name);
    if (!placed || placed.node.isEnabled() === isSeen) return;
    placed.node.setEnabled(isSeen);
    this.changed();
  }

  /** Whether a thing is there to be seen, once it has loaded. */
  isShown(name: string): boolean {
    return this.things.get(name)?.node.isEnabled() ?? false;
  }

  remove(name: string): void {
    const placed = this.things.get(name);
    if (!placed) return;
    this.things.delete(name);
    this.meshes.delete(placed);
    placed.node.dispose();
    this.changed();
  }

  /** Takes away everything whose name this refuses. */
  keepOnly(kept: (name: string) => boolean): void {
    for (const name of [...this.things.keys()]) if (!kept(name)) this.remove(name);
  }

  /** The highest point of a thing. */
  topOf(name: string): number | null {
    return this.things.get(name)?.top ?? null;
  }

  /** The points of a thing, or of one of many, furthest out on every side: what it covers, from wherever it is seen. None until its model has loaded. */
  outlineOf(name: string, copy = 0): readonly Vector3[] {
    const placed = this.things.get(name);
    const meshes = placed && this.meshes.get(placed);
    if (!placed || !meshes) return [];
    const outline = placed.outline ??= furthestOut(meshes, placed.copies.length > 0 ? "small" : "large");
    const one = placed.copies[copy];
    return one ? one.outline ??= outline.map((point) => spotIn(point, one.at)) : outline;
  }

  /** What a thing is drawn of: null until its model has loaded, and nothing if it couldn't be. */
  meshesOf(name: string): readonly AbstractMesh[] | null {
    const placed = this.things.get(name);
    return (placed && this.meshes.get(placed)) ?? null;
  }

  /** The room a thing takes, in the world. */
  boundsOf(name: string): { readonly min: Vector3; readonly max: Vector3 } | null {
    const bounds = this.things.get(name)?.node.getHierarchyBoundingVectors(true);
    return bounds ? { min: Vector3.of(bounds.min), max: Vector3.of(bounds.max) } : null;
  }

  /** The corners of the boxes round a thing's parts, in the world: the room it takes, whichever way it is turned. None until its model has loaded. */
  cornersOf(name: string): readonly Vector3[] {
    const placed = this.things.get(name);
    const parts = (placed && this.meshes.get(placed)) ?? [];
    return parts.filter((mesh) => mesh.getTotalVertices() > 0).flatMap((mesh) => mesh.getBoundingInfo().boundingBox.vectorsWorld.map(Vector3.of));
  }

  /**
   * The room a thing takes where it stands, by all it is made of but for what one steps over or walks on, band by band of
   * height over the ground there; none until its model has loaded, and as it was then however its pieces move. `piece`: every
   * square of so many metres of it on its own, for what one may walk into. `floor`: how high the floor is that one walks on
   * instead of the ground, such as a loft's.
   */
  roomOf(name: string, piece = Infinity, floor?: number): Room {
    const placed = this.things.get(name);
    const meshes = placed && this.meshes.get(placed);
    if (!placed || !meshes) return [];
    const measured = floor === undefined ? `${piece}` : `${piece} over ${floor}`;
    const room = placed.rooms.get(measured) ?? roomOfFaces(meshes.flatMap((mesh) => facesOver(mesh, floor === undefined ? this.underfoot : () => floor, placed.passed)), piece, STEPPED_OVER);
    placed.rooms.set(measured, room);
    return room;
  }

  /** Whether that room is known already: working it out takes a while. */
  isMeasured(name: string, piece = Infinity): boolean {
    return this.things.get(name)?.rooms.has(`${piece}`) ?? true;
  }

  get loading(): boolean {
    return this.loads.size > 0;
  }

  /** The names of all that stands there. */
  get names(): readonly string[] {
    return [...this.things.keys()];
  }

  /** What all that is to be seen is drawn of. */
  get drawn(): readonly AbstractMesh[] {
    return [...this.meshes].flatMap(([placed, meshes]) => (placed.node.isEnabled() ? meshes : []));
  }

  /** Loads a model and has it stand under a name, unless what stands there was asked for in the same words. */
  private put(name: string, asked: Thing | Things, model: string, stand: (placed: Placed, model: AssetContainer) => readonly AbstractMesh[]): void {
    const key = JSON.stringify(asked);
    if (this.things.get(name)?.key === key) return;
    this.remove(name);
    const copies = "at" in asked ? asked.at.map((thing) => ({ at: placeMatrix(thing), outline: null })) : [];
    const placed: Placed = { key, node: new TransformNode(name, this.scene), copies, top: "height" in asked ? asked.height : 0, outline: null, passed: "passed" in asked ? asked.passed : undefined, rooms: new Map() };
    this.things.set(name, placed);
    const load = this.load(placed, model, stand).finally(() => this.loads.delete(load));
    this.loads.add(load);
  }

  private async load(placed: Placed, model: string, stand: (placed: Placed, model: AssetContainer) => readonly AbstractMesh[]): Promise<void> {
    try {
      const container = await this.library.get(model);
      if (placed.node.isDisposed()) return;
      this.meshes.set(placed, stand(placed, container));
      placed.top = placed.node.getHierarchyBoundingVectors(true).max.y;
      this.changed();
    } catch (error) {
      this.meshes.set(placed, []);
      console.warn(`${model} couldn't be put in the camp`, error);
    }
  }
}

/** A mesh's corners, in the world but their height over the ground, and those of its faces that one can't go under, for each place it stands in; of a thing `passed` only somewhere, those near to there. */
function facesOver(mesh: AbstractMesh, underfoot: (at: GroundPoint) => number, passed: Thing["passed"]): readonly { readonly corners: ArrayLike<number>; readonly faces: ArrayLike<number> }[] {
  const [corners, faces] = [mesh.getVerticesData("position"), mesh.getIndices()];
  if (!corners || !faces) return [];
  const world = mesh.computeWorldMatrix(true);
  const stands = mesh instanceof Mesh && mesh.hasThinInstances ? mesh.thinInstanceGetWorldMatrices().map((copy) => copy.multiply(world)) : [world];
  return stands.map((at) => {
    const placed = spotsIn(corners, at);
    for (let corner = 0; corner < placed.length; corner += 3) placed[corner + 1]! -= underfoot({ x: placed[corner] as number, z: placed[corner + 2] as number });
    const isInTheWay = (first: number) => {
      const face = [0, 1, 2].map((side) => Vector3.FromArray(placed, (faces[first + side] ?? 0) * 3));
      const isNear = !passed || distanceTo(passed, { x: middleOf(face, "x"), z: middleOf(face, "z") }) < passed.clear;
      return isNear && face.some(({ y }) => y < OVER_HEADS);
    };
    const inTheWay = Array.from({ length: Math.floor(faces.length / 3) }, (_, face) => isInTheWay(face * 3));
    return { corners: placed, faces: Array.from(faces).filter((_, index) => inTheWay[Math.floor(index / 3)]) };
  });
}

const middleOf = (corners: readonly Vector3[], axis: "x" | "z"): number => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length;

/** How many times its size a thing may be to go into this room. */
export const scaleFor = ({ wide, tall, deep }: Fit, size: Vector3): number => Math.min(wide / size.x, tall / size.y, deep / size.z);

/** The size of a model that hasn't been put anywhere yet. */
function sizeOf(model: TransformNode): Vector3 {
  const { min, max } = model.getHierarchyBoundingVectors(true);
  return Vector3.of(max).subtract(min);
}

/** Where a thing stands, as Babylon has it. */
export function placeMatrix({ x, z, turn, height, scale = 1 }: Omit<Thing, "model">): Matrix {
  return Matrix.Compose(new Vector3(scale, scale, scale), Quaternion.RotationAxis(Vector3.Up(), turnOf(turn)), new Vector3(x, height - SUNK, z));
}

/** A turn as Babylon counts it, in radians: 0 faces +Z, away from the viewer. */
export function turnOf(turn: number): number {
  return Math.PI - (turn * Math.PI) / 180;
}

/** A place on the ground as a point of the scene. */
export function pointAt({ x, z }: { readonly x: number; readonly z: number }, height: number): Vector3 {
  return new Vector3(x, height, z);
}
