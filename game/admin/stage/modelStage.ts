import { AnimationGroup, ArcRotateCamera, BoundingInfo, Color3, Mesh, PBRMaterial, Quaternion, Scene, Vector3 } from "@babylonjs/core";
import type { AbstractEngine, AbstractMesh, AssetContainer, InstantiatedEntries, Material, Node, TransformNode } from "@babylonjs/core";
import { fittingOf } from "../../src/presentation/battle/babylon/fitting.ts";
import { openModel } from "../../src/presentation/battle/babylon/modelFile.ts";
import type { Figure, FigureMove, ModelLoader, Move, WorkedMove } from "./figure.ts";
import { loadingOf } from "./loading.ts";
import type { StageDress, StageLook, StageLookFactory } from "./stageLook.ts";
import { WorkedMoves } from "./workedMoves.ts";
import type { Worker } from "./workedMoves.ts";

/** The least room a figure in a row is given, in metres: a fighter's, so a warband stands evenly. */
const SPACING = 0.95;
/** Metres left between a wide figure, such as a house, and the next. */
const GAP = 0.4;
/** How much room the camera leaves round what it shows. */
const FRAMING_MARGIN = 1.25;
/** How much more it leaves on each side of a thing in focus, in metres, so the hand that holds it is seen too. */
const FOCUS_ROOM = 0.25;
/** The camera's angle from straight overhead, in radians. */
const CAMERA_TILT = 1.2;
/** The camera faces the figures: glTF models face +Z, so it stands on that side. */
const CAMERA_TURN = Math.PI / 2;
/** At a thing in focus it looks from the side of the hand that holds it, where blades show their flat and no clothes are in the way. */
const FOCUS_TURN = CAMERA_TURN - 0.9;
/** How far above a figure's head its label sits, in metres, and how much room the label takes there, as a share of the figure's height. */
const LABEL_RISE = 0.12;
const LABEL_ROOM = 0.12;
/** The move a figure is shown making at first. */
const FIRST_MOVE = "idle";
/** How far through a move each figure is ahead of the one before it, as a share of the move: the golden section, which keeps any few of them as far apart as they can be. */
const APART = 0.618;
/** How long a figure stays as a move that ends leaves it, such as lying dead, before it makes the move again, in seconds. */
const REST = 0.9;
/**
 * A model that shares its clips with others holds none of its own: its skeleton's glTF extras name the
 * file they are in, from the model's own folder. The clips move bones of the same names.
 */
const CLIPS_EXTRA = "clips";
/** A mesh joined of several pieces says in its glTF extras which triangles are whose: each piece's name with how many are its, in their order. */
const PIECES_EXTRA = "pieces";
/** Stands in for the page's address when finding a shared clips file from a model's: only the path is kept. */
const MODEL_ADDRESS = "http://models.invalid";

/** A figure on the stage: what was made of its models, its clips where it shares them, the moves it can make, and where its label goes. */
interface Shown {
  readonly entries: InstantiatedEntries[];
  readonly clips: AnimationGroup[];
  readonly moves: readonly FigureMove[];
  /** Those of its moves that code works out, and what they are made with. */
  readonly worked: readonly WorkedMove[];
  readonly worker: Worker | null;
  readonly materials: Material[];
  /** What is drawn by code in it, such as water. */
  readonly surfaces: readonly Mesh[];
  readonly label: string | undefined;
  readonly forScale: boolean;
  /** Which of its eyes are gone. */
  readonly lostEyes: readonly number[];
  readonly top: Vector3;
  /** What hangs from its bones, such as a sword in its hand. */
  readonly attached: readonly InstantiatedEntries[];
  /** Those of them the figure is shown for, where it isn't shown for itself. */
  readonly inFocus: readonly InstantiatedEntries[];
  /** What each of its meshes is when it is pointed at, for those that are something. */
  readonly parts: ReadonlyMap<AbstractMesh, PartOfFace>;
  /** Fits the move it is held in now to its body, and says how far it is to be raised to be on the ground, in metres; null for what has no body. */
  readonly fit: (() => number) | null;
  /** Shows what its weapon shoots as it is held now, or puts it away, and pulls the weapon's string; null for one with nothing to be seen on it. */
  readonly load: (() => void) | null;
}

/** What a triangle of a mesh is when it is pointed at, by its number; nothing where it is no part of anything. */
type PartOfFace = (face: number) => string | undefined;

/** Where a figure's label is on the screen, in pixels from the canvas's top left. */
export interface LabelSpot {
  readonly label: string;
  readonly x: number;
  readonly y: number;
}

/** How a stage is looked at: which way the camera is turned, from how far, at what, how many figures it shows, and the move they were asked for. */
export interface StageSight {
  readonly figures: number;
  readonly turn: number;
  readonly tilt: number;
  readonly radius: number;
  readonly aim: Vector3;
  /** Whether the user came nearer, went further or moved aside: otherwise it is looked at as the stage itself framed it. */
  readonly moved: boolean;
  readonly move: string;
}

/**
 * A 3D stage that shows figures standing in a row on the ground, in the look given, framed by a
 * camera that can be turned: the editor's preview of what the game will assemble at runtime.
 */
export class ModelStage {
  readonly scene: Scene;
  readonly camera: ArcRotateCamera;
  private readonly engine: AbstractEngine;
  private readonly load: ModelLoader;
  private readonly look: StageLook;
  private readonly containers = new Map<string, Promise<AssetContainer>>();
  private shown: Shown[] = [];
  /** The models of the figures the camera was last pointed at. */
  private framed = "";
  /** From how far, and at what, the stage itself last set the camera to look. */
  private framing: { readonly radius: number; readonly aim: Vector3 } | null = null;
  /** The camera is turned as another stage's was. */
  private turned = false;
  /** The camera stays as it was set if this many figures are shown next. */
  private setFor = 0;
  private asked = FIRST_MOVE;
  /** The clips that came to their end, each with how long it still rests before it is played again, in seconds. */
  private readonly resting = new Map<AnimationGroup, number>();
  private readonly workedMoves = new WorkedMoves(REST);
  /** Counts calls to show, so a slower one that was overtaken drops what it built. */
  private generation = 0;

  constructor(engine: AbstractEngine, load: ModelLoader, look: StageLookFactory) {
    this.engine = engine;
    this.load = load;
    this.scene = new Scene(engine);
    this.camera = new ArcRotateCamera("camera", CAMERA_TURN, CAMERA_TILT, 4, new Vector3(0, 0.9, 0), this.scene);
    this.camera.minZ = 0.05;
    this.camera.lowerRadiusLimit = 0.3;
    this.camera.wheelDeltaPercentage = 0.01;
    this.look = look(this.scene, this.camera);
    this.scene.onBeforeAnimationsObservable.add(() => {
      const seconds = engine.getDeltaTime() / 1000;
      this.playAgain(seconds);
      this.workedMoves.update(seconds);
    });
    this.scene.onAfterAnimationsObservable.add(() => this.shown.forEach(suit));
  }

  /** How it is looked at now; null before it showed anything. */
  get sight(): StageSight | null {
    const { alpha: turn, beta: tilt, radius, target } = this.camera;
    const moved = !this.framing || radius !== this.framing.radius || !target.equals(this.framing.aim);
    return this.framed === "" ? null : { figures: this.shown.length, turn, tilt, radius, aim: target.clone(), moved, move: this.asked };
  }

  /** Looks at what is shown next as another stage did, such as one that shows the same in another look: from the same side, and as near where the user chose how near and as many figures stand. */
  lookAs({ figures, turn, tilt, radius, aim, moved, move }: StageSight): void {
    this.camera.target = aim.clone();
    this.camera.alpha = turn;
    this.camera.beta = tilt;
    this.camera.radius = radius;
    this.asked = move;
    this.turned = true;
    this.setFor = moved ? figures : 0;
  }

  /** Shows these figures in place of those shown before. Says which models couldn't be read. */
  async show(figures: readonly Figure[]): Promise<readonly string[]> {
    const generation = ++this.generation;
    const problems: string[] = [];
    const built: Shown[] = [];
    for (const figure of figures) {
      const shown = await this.build(figure, problems);
      if (shown) built.push(shown);
    }
    standInRow(built);
    if (generation !== this.generation) {
      built.forEach(dispose);
      return problems;
    }
    this.workedMoves.stop();
    this.shown.forEach(dispose);
    this.shown = built.map((shown) => ({ ...shown, top: this.topOf(shown) }));
    for (const shown of this.shown) unveil(shown, true);
    this.look.show({ meshes: this.shown.flatMap(meshesOf), surfaces: this.shown.flatMap(({ surfaces }) => surfaces), bodies: this.shown.flatMap(({ entries, lostEyes }) => entries.flatMap(({ skeletons }) => skeletons.map((skeleton) => ({ skeleton, lostEyes })))) });
    this.play(this.asked);
    // The same figures dressed otherwise are looked at from where the camera was left, such as close to a head.
    const models = JSON.stringify(figures.map((figure) => figure.body ?? figure.model));
    // What a hand holds is elsewhere in another version, whose figure is another size.
    const isSet = this.setFor === this.shown.length && this.shown.every(({ inFocus }) => inFocus.length === 0);
    if (this.framed === "" && !this.turned) this.camera.alpha = this.front;
    if (models !== this.framed && !isSet) this.frame();
    this.setFor = 0;
    this.framed = models;
    return problems;
  }

  /** How many triangles the figures shown are drawn with, all together. */
  triangles(): number {
    return this.shown.flatMap(meshesOf).filter((mesh) => mesh.isEnabled()).reduce((sum, mesh) => sum + (mesh.getTotalIndices() || mesh.getTotalVertices()) / 3, 0);
  }

  /** The moves the figures shown can make, each once: any of them may lack some. What stands by for scale has none to show. */
  moves(): readonly Move[] {
    const moves = this.shown.flatMap((shown): readonly Move[] => (shown.forScale ? [] : [...shown.moves, ...shown.worked]));
    return moves.filter((move, index) => moves.findIndex((other) => other.id === move.id) === index);
  }

  /** The move the figures were last asked for that any of them can make, or their first. */
  playing(): string | undefined {
    const moves = this.moves();
    return (moves.find((move) => move.id === this.asked) ?? firstOf(moves))?.id;
  }

  /** Every figure makes this move, over and over; one that can't makes its first, as what stands by for scale always does. Those that go on and on are each at a moment of their own. */
  play(id: string): void {
    this.asked = id;
    this.resting.clear();
    this.workedMoves.stop();
    for (const [index, shown] of this.shown.entries()) {
      const worked = shown.worked.find((candidate) => candidate.id === id) ?? shown.worked[0];
      if (worked && shown.worker) this.workedMoves.play(worked, shown.worker);
      const move = (shown.forScale ? undefined : shown.moves.find((candidate) => candidate.id === id)) ?? firstOf(shown.moves);
      for (const clip of animationsOf(shown)) {
        clip.stop(true);
        if (clip.name !== move?.clip) continue;
        clip.start(!move.ends);
        if (!move.ends) clip.goToFrame(clip.from + ((index * APART) % 1) * (clip.to - clip.from));
      }
    }
  }

  /** Plays the clips that have rested long enough once more. */
  private playAgain(seconds: number): void {
    for (const [clip, left] of this.resting) {
      if (left > seconds) this.resting.set(clip, left - seconds);
      else {
        this.resting.delete(clip);
        clip.start(false);
      }
    }
  }

  /** Where each label goes on a canvas of this size, as the camera sees the figures now. */
  labelSpots(width: number, height: number): readonly LabelSpot[] {
    return this.shown.flatMap(({ label, top }) => {
      if (!label) return [];
      const { x, y } = this.look.spotOf(top, width, height);
      return [{ label, x, y }];
    });
  }

  /** What is drawn at this spot of the canvas, in page pixels from its top left: the part of a figure in front there, as the figure names it. */
  partAt(x: number, y: number): string | null {
    const parts = new Map(this.shown.flatMap((shown) => [...shown.parts]));
    const hit = asPosed([...parts.keys()], () => this.scene.pick(x, y, (mesh) => parts.has(mesh) && mesh.isEnabled()));
    return (hit.pickedMesh && parts.get(hit.pickedMesh)?.(hit.faceId)) ?? null;
  }

  /** Waits until all that is shown can be drawn: a model's shaders and pictures are made ready after it is there. */
  async ready(): Promise<void> {
    await this.scene.whenReadyAsync();
  }

  render(): void {
    this.look.draw();
  }

  dispose(): void {
    this.generation += 1;
    this.workedMoves.stop();
    this.shown.forEach(dispose);
    this.shown = [];
    this.look.dispose();
    this.scene.dispose();
  }

  private async build(figure: Figure, problems: string[]): Promise<Shown | null> {
    const body = await this.instantiate(figure.model, problems);
    if (!body) return null;
    // Out of sight until all of it is there, with what stood on the stage before still shown.
    unveil({ entries: [body] }, false);
    // The figure's own bones, found before anything is put on it: what it wears has bones of the same names.
    const bones = nodesByName(body);
    const materials: Material[] = [];
    const { scenery } = figure;
    const dress = scenery === undefined ? (mesh: Mesh) => this.look.body(mesh) : (mesh: Mesh) => this.look.scenery(mesh, scenery);
    paint(body, figure, materials, dress);
    const worker = figure.worked ? { mesh: meshesOf({ entries: [body] })[0] as Mesh, before: await this.stoodBefore(figure, body, materials, dress, problems) } : null;
    const surfaces = this.surfacesOf(figure, body.rootNodes[0] as TransformNode);
    const entries = [body];
    const parts = new Map<AbstractMesh, PartOfFace>();
    const isPart = (model: InstantiatedEntries, part: string | undefined) => part !== undefined && meshesOf({ entries: [model] }).forEach((mesh) => parts.set(mesh, () => part));
    isPart(body, figure.part);
    const { pieces } = figure;
    if (pieces) { for (const mesh of meshesOf({ entries: [body] })) parts.set(mesh, partsByPiece(mesh, pieces)); }
    const attached: InstantiatedEntries[] = [];
    const inFocus: InstantiatedEntries[] = [];
    const [weapons, shot]: [TransformNode[], TransformNode[]] = [[], []];
    for (const piece of figure.worn ?? []) {
      const made = await this.instantiate(piece.model, problems);
      if (!made) continue;
      paint(made, { ...figure, show: undefined, tints: piece.tints }, materials, dress);
      isPart(made, piece.part);
      follow(made, body, bones);
      entries.push(made);
    }
    for (const attachment of figure.attached ?? []) {
      const bone = body.skeletons[0]?.bones.find((candidate) => candidate.name === attachment.bone)?.getTransformNode();
      if (!bone) {
        problems.push(`${figure.model} has no bone ${attachment.bone}`);
        continue;
      }
      const part = await this.instantiate(attachment.model, problems);
      const holder = part?.rootNodes[0] as TransformNode | undefined;
      if (!part || !holder) continue;
      for (const mesh of meshesOf({ entries: [part] })) this.look.held(mesh as Mesh);
      isPart(part, attachment.part);
      putInside(holder, bone);
      const [x, y, z] = attachment.offset ?? [0, 0, 0];
      const [turnX, turnY, turnZ] = (attachment.turn ?? [0, 0, 0]).map((degrees) => (degrees * Math.PI) / 180);
      holder.position = new Vector3(x, y, z);
      holder.rotationQuaternion = Quaternion.FromEulerAngles(turnX ?? 0, turnY ?? 0, turnZ ?? 0);
      attached.push(part);
      (attachment.loaded ? shot : weapons).push(holder);
      if (attachment.inFocus) inFocus.push(part);
    }
    const [skeleton] = body.skeletons;
    // Whatever it wears lies under it too; what it holds may hang into the ground.
    const dressed = meshesOf({ entries }).filter((mesh) => mesh.isEnabled(false));
    const fit = skeleton ? fittingOf(skeleton, dressed) : null;
    const load = weapons[0] && shot[0] ? loadingOf(weapons[0], shot[0]) : null;
    entries.push(...attached);
    const made = { entries, clips: await this.sharedClips(figure.model, bones, problems) };
    const clips = animationsOf(made);
    // Only a move that ends does so by itself: one that goes on and on is stopped.
    for (const clip of clips) clip.onAnimationGroupEndObservable.add(() => this.resting.set(clip, REST));
    return { attached, inFocus, parts, fit, load, surfaces, ...made, moves: movesOf(figure, clips), worked: figure.worked ?? [], worker, materials, label: figure.label, forScale: figure.forScale === true, lostEyes: figure.lostEyes ?? [], top: Vector3.Zero() };
  }

  /** What stood in a figure's place before it, there in its model but out of sight. */
  private async stoodBefore(figure: Figure, body: InstantiatedEntries, materials: Material[], dress: StageDress["body"], problems: string[]): Promise<Mesh | null> {
    const before = figure.before === undefined ? null : await this.instantiate(figure.before, problems);
    if (!before) return null;
    paint(before, figure, materials, dress);
    const [root, holder] = [before.rootNodes[0], body.rootNodes[0]] as [TransformNode, TransformNode];
    const [mesh] = meshesOf({ entries: [before] }) as Mesh[];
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

  /** The clips a model shares with others, read once, made to move this copy's bones, by name. None where it names none. */
  private async sharedClips(model: string, bones: ReadonlyMap<string, Node>, problems: string[]): Promise<AnimationGroup[]> {
    const named = (await this.container(model)).transformNodes.map(clipsNamedBy).find((name) => name !== undefined);
    if (!named) return [];
    const url = besideModel(model, named);
    let clips: AssetContainer;
    try {
      clips = await this.container(url);
    } catch (error) {
      problems.push(`${url}, the clips ${model} names, couldn't be read: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }
    return clips.animationGroups.map((group) => {
      const copy = new AnimationGroup(group.name, this.scene);
      for (const { animation, target } of group.targetedAnimations) {
        const bone = bones.get((target as Node).name);
        if (bone) copy.addTargetedAnimation(animation, bone);
      }
      return copy;
    });
  }

  private async instantiate(url: string, problems: string[]): Promise<InstantiatedEntries | null> {
    try {
      return (await this.container(url)).instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    } catch (error) {
      problems.push(`${url} couldn't be read: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /** Each model's file is read once; every figure that shows it gets its own copy. */
  private container(url: string): Promise<AssetContainer> {
    let container = this.containers.get(url);
    if (!container) {
      container = this.load(url).then((bytes) => openModel(bytes, this.scene));
      container.catch(() => this.containers.delete(url));
      this.containers.set(url, container);
    }
    return container;
  }

  /** Just over the head: a sword held up or out to a side moves the label nowhere. */
  private topOf(shown: Shown): Vector3 {
    const root = shown.entries[0]?.rootNodes[0];
    if (!root) return Vector3.Zero();
    const held = new Set(meshesOf({ entries: shown.attached }));
    const { min, max } = boundsOf([root], (mesh) => !held.has(mesh));
    return new Vector3((min.x + max.x) / 2, max.y + LABEL_RISE, (min.z + max.z) / 2);
  }

  /** Turns the camera back to the front of what is shown, far enough back to see all of it, as after the user moved it about. */
  resetView(): void {
    this.camera.alpha = this.front;
    this.camera.beta = CAMERA_TILT;
    this.frame();
  }

  /** The side to look at what is shown from. */
  private get front(): number {
    return this.shown.some(({ inFocus }) => inFocus.length > 0) ? FOCUS_TURN : CAMERA_TURN;
  }

  /** Points the camera at the figures shown, or at what is in focus, far enough back to see all of it, and all that the figures hold. */
  private frame(): void {
    if (this.shown.length === 0) return;
    // A thing in hand is where the pose has it only once a frame of that was drawn.
    this.render();
    const inFocus = this.shown.flatMap((shown) => shown.inFocus).flatMap(({ rootNodes }) => rootNodes);
    const roots = inFocus.length > 0 ? inFocus : this.shown.flatMap(({ entries }) => entries.slice(0, 1)).flatMap(({ rootNodes }) => rootNodes);
    const held = new Set(this.shown.flatMap(({ attached }) => meshesOf({ entries: attached })));
    const around = boundsOf(roots);
    if (inFocus.length === 0 && this.shown.some((shown) => shown.label)) around.max.y += (around.max.y - around.min.y) * LABEL_ROOM;
    // At the figures themselves, wherever what they hold reaches: they look no smaller for a sword held out in front.
    const aim = inFocus.length > 0 ? around : boundsOf(roots, (mesh) => !held.has(mesh));
    const centre = new Vector3((aim.min.x + aim.max.x) / 2, (around.min.y + around.max.y) / 2, (aim.min.z + aim.max.z) / 2);
    const across = (axis: "x" | "z") => 2 * Math.max(around.max[axis] - centre[axis], centre[axis] - around.min[axis]);
    // From the same side as before: by itself the camera would stay where it is and turn to its new target.
    this.camera.setTarget(centre, false, false, true);
    const aspect = this.engine.getAspectRatio(this.camera) || 1;
    const size = Math.max(around.max.y - around.min.y, across("x") / aspect, across("z")) + (inFocus.length > 0 ? 2 * FOCUS_ROOM : 0);
    this.camera.radius = (size / 2 / Math.tan(this.camera.fov / 2)) * FRAMING_MARGIN;
    this.framing = { radius: this.camera.radius, aim: centre };
  }
}

/** Looks something up while each mesh is taken to be where its bones have it now, as it is drawn, rather than where it was modelled. */
function asPosed<Found>(meshes: readonly AbstractMesh[], look: () => Found): Found {
  const boxes = meshes.map((mesh) => mesh.getBoundingInfo());
  const asModelled = boxes.map(({ minimum, maximum }) => new BoundingInfo(minimum.clone(), maximum.clone()));
  for (const mesh of meshes) mesh.refreshBoundingInfo({ applySkeleton: true, applyMorph: true });
  const found = look();
  // The camera is set by the boxes as modelled, whatever move was being made.
  meshes.forEach((mesh, index) => mesh.setBoundingInfo(asModelled[index] as BoundingInfo));
  return found;
}

/** The box round all the meshes of these nodes that aren't left out of the picture, or round those of them `counted`. */
function boundsOf(roots: readonly Node[], counted: (mesh: AbstractMesh) => boolean = () => true): { readonly min: Vector3; readonly max: Vector3 } {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const root of roots) {
    const bounds = root.getHierarchyBoundingVectors(true, (mesh) => mesh.isEnabled(false) && counted(mesh));
    min.minimizeInPlace(bounds.min);
    max.maximizeInPlace(bounds.max);
  }
  return { min, max };
}

/**
 * Stands the figures side by side, centred on the origin, each given room for its width. Seen from the
 * front, +X is on the left, so the first figure stands furthest along it. What belongs under the ground, such as a hole,
 * stands on it here, as it couldn't be seen otherwise.
 */
function standInRow(figures: readonly Shown[]): void {
  const roots = figures.map((shown) => shown.entries[0]?.rootNodes[0] as TransformNode | undefined);
  const spans = roots.map((root) => {
    if (!root) return { centre: 0, width: 0 };
    const { min, max } = root.getHierarchyBoundingVectors(true);
    const isUnderground = min.y + max.y < 0;
    if (isUnderground) root.position.y -= min.y;
    return { centre: (min.x + max.x) / 2, width: max.x - min.x };
  });
  const rooms = spans.map((span) => Math.max(SPACING, span.width + GAP));
  let edge = rooms.reduce((sum, room) => sum + room, 0) / 2;
  roots.forEach((root, index) => {
    const room = rooms[index] ?? 0;
    if (root) root.position.x = edge - room / 2 - (spans[index]?.centre ?? 0);
    edge -= room;
  });
}

/** Suits the move a figure makes to its body, as the game does: its arms stay out of its flesh and clothes, and it is on the ground where it lies or kneels. */
function suit({ entries, fit, load }: Shown): void {
  const root = entries[0]?.rootNodes[0] as TransformNode | undefined;
  if (!root || !fit) return;
  root.position.y = 0;
  for (const node of [root, ...root.getDescendants(false)]) node.computeWorldMatrix(true);
  root.position.y = fit();
  load?.();
}

/** Shows a figure's body and all that hangs from it, or takes it out of sight. */
function unveil(shown: { readonly entries: readonly InstantiatedEntries[] }, seen: boolean): void {
  for (const root of shown.entries[0]?.rootNodes ?? []) root.setEnabled(seen);
}

/** Every mesh with something to draw, once each: parts held at bones are inside their body's root too. */
function meshesOf(shown: { readonly entries: readonly InstantiatedEntries[] }): AbstractMesh[] {
  return [...new Set(shown.entries.flatMap((entries) => entries.rootNodes.flatMap((root) => root.getChildMeshes(false))))].filter((mesh) => mesh.getTotalVertices() > 0);
}

/** A mesh's name as the model gave it: glTF splits a mesh of several materials into primitives. */
function baseName(name: string): string {
  return name.replace(/_primitive\d+$/, "");
}

/** Shows, colours and shapes a model's meshes the way its figure asks, then dresses them for the stage's look; the materials made for it are added to those to dispose of. */
function paint(model: InstantiatedEntries, asked: Pick<Figure, "show" | "hide" | "tints" | "shapes" | "exactColours">, materials: Material[], dress: StageDress["body"]): void {
  for (const mesh of meshesOf({ entries: [model] })) {
    const name = baseName(mesh.name);
    mesh.setEnabled((!asked.show || asked.show.includes(name)) && !asked.hide?.includes(name));
    mesh.receiveShadows = true;
    const tint = asked.tints?.[name];
    if (tint && mesh.material) materials.push(mesh.material = tinted(mesh.material, tint, asked.exactColours === true));
    takeShapes(mesh, asked.shapes ?? {});
    dress(mesh as Mesh);
  }
}

/** Takes each shape a mesh has as far as asked. */
function takeShapes(mesh: AbstractMesh, shapes: Readonly<Record<string, number>>): void {
  const manager = mesh.morphTargetManager;
  for (let index = 0; index < (manager?.numTargets ?? 0); index++) {
    const shape = manager?.getTarget(index);
    if (shape) shape.influence = shapes[shape.name] ?? 0;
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

/** Puts a model inside another's node, where it is as modelled: its root turns glTF's axes into the stage's, which the other's root already does. */
function putInside(root: TransformNode, holder: TransformNode): void {
  root.parent = holder;
  root.position = Vector3.Zero();
  root.rotationQuaternion = Quaternion.Identity();
  root.scaling = Vector3.One();
}

function nodesByName(model: InstantiatedEntries): Map<string, Node> {
  return new Map(model.rootNodes.flatMap((root) => [root, ...root.getDescendants(false)]).map((node) => [node.name, node]));
}

/** A copy of the material in this colour: as it is written, or, where it must come out exactly so, in the linear light the stage draws in. */
function tinted(material: Material, hex: string, exact: boolean): Material {
  const copy = material.clone(`${material.name} ${hex}`) ?? material;
  const colour = Color3.FromHexString(hex);
  if (copy instanceof PBRMaterial) copy.albedoColor = exact ? colour.toLinearSpace() : colour;
  return copy;
}

/** The file of clips a node names in its glTF extras, if it names one. */
function clipsNamedBy(node: TransformNode): string | undefined {
  const named = extraOf(node, CLIPS_EXTRA);
  return typeof named === "string" && named !== "" ? named : undefined;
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

/** What a node says under this name in its glTF extras. */
function extraOf(node: TransformNode, name: string): unknown {
  return (node.metadata as { gltf?: { extras?: Record<string, unknown> } } | null)?.gltf?.extras?.[name];
}

/** Where a file a model names, from the model's own folder, is. */
function besideModel(model: string, relative: string): string {
  const found = new URL(relative, new URL(model, MODEL_ADDRESS));
  return found.origin === MODEL_ADDRESS ? found.pathname : found.href;
}

/** The moves a figure can make with these clips: those it is shown making, or, where it says none that it can, one for each clip. */
function movesOf(figure: Figure, clips: readonly AnimationGroup[]): readonly FigureMove[] {
  const names = [...new Set(clips.map((clip) => clip.name))];
  const asked = (figure.moves ?? []).filter((move) => names.includes(move.clip));
  return asked.length > 0 ? asked : names.map((name) => ({ id: name, label: worded(name), clip: name }));
}

/** The move a figure makes when it can't make the one asked for. */
function firstOf<Each extends Move>(moves: readonly Each[]): Each | undefined {
  return moves.find((move) => move.id === FIRST_MOVE) ?? moves[0];
}

/** A clip's name as words: "get-up" as "Get up". */
function worded(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1).replaceAll("-", " ");
}

/** A figure's animations: its models' own and the clips it shares. */
function animationsOf(shown: Pick<Shown, "entries" | "clips">): AnimationGroup[] {
  return [...shown.entries.flatMap((entries) => entries.animationGroups), ...shown.clips];
}

/** The clips first, then the parts, then the body they hang from. */
function dispose(shown: Shown): void {
  for (const clip of shown.clips) clip.dispose();
  for (const entries of [...shown.entries].reverse()) entries.dispose();
  for (const material of shown.materials) material.dispose();
}
