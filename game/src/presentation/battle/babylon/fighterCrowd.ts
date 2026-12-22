import { Color3, Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Mesh, Scene, TransformNode } from "@babylonjs/core";
import type { Activity, BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import type { PartFit } from "../../../domain/model/look";
import type { FighterFigure, HeldPart } from "../fighterFigure";
import type { BakedBody, SharedMesh } from "./bakedBody";
import { BAKE_FPS, bakeBody, offsetToStart, sharedMesh, shownRow, UNTINTED } from "./bakedBody";
import { InstanceBatch } from "./instanceBatch";
import type { ModelLibrary } from "./modelLibrary";

/** The clip each thing a fighter does plays. */
const CLIPS: Readonly<Record<Activity, string>> = { idle: "idle", moving: "walk", striking: "attack", down: "death" };
/** Only these clips are baked: a body's model holds many more. */
const PLAYED = new Set(Object.values(CLIPS));
/** Clips that play once from their start and then hold their last frame. */
const PLAYED_ONCE = new Set(["death"]);
/** How fast a fighter turns to face a new way, in radians a second. */
const TURN_SPEED = 10;
const FLOATS_PER_MATRIX = 16;
/** The fit of a part held as its model is. */
const AS_MADE: PartFit = { turn: { x: 0, y: 0, z: 0 }, offset: { x: 0, y: 0, z: 0 } };

/** Whether a fighter standing here is too far from the camera to show more than its body's simple copy. */
export type FarTest = (at: Vector3) => boolean;

const NEVER_FAR: FarTest = () => false;

/** Draws fighters' meshes with materials of its own, once each as its model loads: a body's, and what fighters hold. */
export interface FighterDress {
  body(mesh: Mesh): void;
  held(mesh: Mesh): void;
}

const AS_THE_MODEL: FighterDress = { body: () => {}, held: () => {} };

/** A part's model, held at a bone: `local` is each mesh's place inside the model without its root's mirror. */
interface HeldModel {
  readonly meshes: readonly (SharedMesh & { readonly local: Matrix })[];
}

/** What a fighter shows now: its clip, when it started, and which way it is turned. */
interface Shown {
  clip: string;
  startedAt: number;
  offset: number;
  turn: number;
  position: Vector3;
  row: number;
}

/** Where a fighter is drawn and what it plays, for effects that take its place, such as a ragdoll. */
export interface FighterPose {
  readonly position: Vector3;
  /** Its turn about the upright, in radians: 0 faces +Z. */
  readonly turn: number;
  /** Its turn and move together, without the model's mirror: a part's instance matrix is `world × placement × worldInverse`. */
  readonly placement: Matrix;
  readonly clip: string;
  /** The row of its body's animation texture shown now. */
  readonly row: number;
  readonly body: BakedBody;
  /** The body's parts it shows, by index into `body.parts`, each in its colour. */
  readonly wears: readonly { readonly part: number; readonly colour: Color3 }[];
}

/**
 * Every fighter wearing the same mesh of the same body is drawn in one go (thin instances), and
 * the graphics card reads the bones from a baked texture, so the CPU does little per fighter. Fighters
 * far from the camera wear their parts' simple copies, and cast shadows with them.
 * Parts held at bones follow the baked sockets. What is drawn is worked out from the battle each frame.
 */
export class FighterCrowd {
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly isFar: FarTest;
  private readonly dress: FighterDress;
  /** Each model's state: loading (a promise), ready, or null when it couldn't be read. */
  private readonly bodies = new Map<string, BakedBody | Promise<unknown> | null>();
  private readonly held = new Map<string, HeldModel | Promise<unknown> | null>();
  private readonly batches = new Map<Mesh, InstanceBatch>();
  private readonly shown = new Map<BattleFighterId, Shown>();
  private readonly hidden = new Set<BattleFighterId>();
  private readonly scratch = { place: new Matrix(), socket: new Matrix(), product: new Matrix() };
  private readonly fits = new WeakMap<HeldPart, Matrix>();
  private lastTime = 0;

  constructor(scene: Scene, library: ModelLibrary, isFar: FarTest = NEVER_FAR, dress: FighterDress = AS_THE_MODEL) {
    this.scene = scene;
    this.library = library;
    this.isFar = isFar;
    this.dress = dress;
  }

  /** Draws every fighter where the battle has it at this time; models load the first time they are needed. */
  draw(fighters: readonly BattleFighter[], figureOf: (fighter: BattleFighter) => FighterFigure | null, time: number): void {
    const elapsed = Math.max(0, time - this.lastTime);
    this.lastTime = time;
    for (const batch of this.batches.values()) batch.begin();
    for (const body of this.bakedBodies()) {
      for (const part of body.parts) {
        part.manager.time = time;
        if (part.far) part.far.manager.time = time;
      }
    }
    const present = new Set<BattleFighterId>();
    for (const fighter of fighters) {
      present.add(fighter.id);
      const figure = figureOf(fighter);
      const body = figure ? this.body(figure.body) : null;
      if (!figure || !body || this.hidden.has(fighter.id)) continue;
      this.drawFighter(fighter, figure, body, time, elapsed);
    }
    for (const id of this.shown.keys()) if (!present.has(id)) this.shown.delete(id);
    for (const batch of this.batches.values()) batch.finish();
  }

  hide(fighterId: BattleFighterId): void {
    this.hidden.add(fighterId);
  }

  show(fighterId: BattleFighterId): void {
    this.hidden.delete(fighterId);
  }

  poseOf(fighterId: BattleFighterId, figure: FighterFigure | null): FighterPose | null {
    const shown = this.shown.get(fighterId);
    const body = figure ? this.body(figure.body) : null;
    if (!shown || !body || !figure) return null;
    const placement = placementOf(shown.turn, shown.position.x, shown.position.z, new Matrix());
    const wears = body.parts.flatMap((part, index) => (figure.show.includes(part.name) ? [{ part: index, colour: colourOf(figure, part.name) }] : []));
    return { position: shown.position.clone(), turn: shown.turn, placement, clip: shown.clip, row: shown.row, body, wears };
  }

  /** Every body baked so far. */
  bakedBodies(): readonly BakedBody[] {
    return [...this.bodies.values()].filter((body): body is BakedBody => body !== null && !(body instanceof Promise));
  }

  /** Whether any model asked for is still loading. */
  get loading(): boolean {
    return [...this.bodies.values(), ...this.held.values()].some((entry) => entry instanceof Promise);
  }

  get casters(): readonly AbstractMesh[] {
    return [...this.batches.keys()];
  }

  /** Resolves once every model asked for so far has loaded (or failed to). */
  async settled(): Promise<void> {
    await Promise.allSettled([...this.bodies.values(), ...this.held.values()].filter((entry) => entry instanceof Promise));
  }

  dispose(): void {
    for (const batch of this.batches.values()) batch.mesh.dispose();
    this.batches.clear();
  }

  private drawFighter(fighter: BattleFighter, figure: FighterFigure, body: BakedBody, time: number, elapsed: number): void {
    const shown = this.follow(fighter, body, time, elapsed);
    const rows = body.clips.get(shown.clip) ?? body.clips.values().next().value;
    if (!rows) return;
    const holding = PLAYED_ONCE.has(shown.clip) && time - shown.startedAt >= (rows.end - rows.start + 1) / BAKE_FPS;
    const setting = holding ? ([Math.max(rows.start, rows.end - 1), rows.end, 0, BAKE_FPS] as const) : ([rows.start, rows.end, shown.offset, BAKE_FPS] as const);
    shown.row = holding ? rows.end : shownRow(time, rows, shown.offset);
    const place = placementOf(shown.turn, fighter.at.x, fighter.at.z, this.scratch.place);
    shown.position.set(fighter.at.x, 0, fighter.at.z);
    const far = this.isFar(shown.position);
    for (const part of body.parts) {
      if (!figure.show.includes(part.name)) continue;
      const drawn = far && part.far ? part.far : part;
      this.batch(drawn.mesh, true).add(drawn.world.multiply(place).multiply(drawn.worldInverse), colourOf(figure, part.name), setting);
    }
    for (const part of figure.held) {
      const held = this.heldModel(part.model);
      const socket = body.sockets.get(part.bone);
      if (!held || !socket) continue;
      Matrix.FromArrayToRef(socket, shown.row * FLOATS_PER_MATRIX, this.scratch.socket);
      // The part's size and fit, in the socket's own axes, come between the part and the socket.
      this.fitMatrix(part).multiplyToRef(this.scratch.socket, this.scratch.socket);
      for (const mesh of held.meshes) {
        mesh.local.multiplyToRef(this.scratch.socket, this.scratch.product);
        this.scratch.product.multiplyToRef(place, this.scratch.product);
        this.batch(mesh.mesh, false).add(this.scratch.product.multiply(mesh.worldInverse));
      }
    }
  }

  /** Keeps track of what a fighter shows: a new clip starts from its first frame, and the fighter turns smoothly. */
  private follow(fighter: BattleFighter, body: BakedBody, time: number, elapsed: number): Shown {
    const clip = CLIPS[fighter.activity];
    const facing = Math.atan2(fighter.facing.x, fighter.facing.z);
    let shown = this.shown.get(fighter.id);
    if (!shown) {
      shown = { clip: "", startedAt: time, offset: 0, turn: facing, position: new Vector3(), row: 0 };
      this.shown.set(fighter.id, shown);
    }
    if (shown.clip !== clip) {
      const rows = body.clips.get(clip);
      shown.clip = clip;
      shown.startedAt = time;
      // Looping clips start anywhere, so fighters doing the same thing don't move as one; the rest start at their beginning.
      shown.offset = rows ? (clip === CLIPS.idle || clip === CLIPS.moving ? spread(fighter.id) * (rows.end - rows.start) : offsetToStart(time, rows)) : 0;
    }
    if (fighter.facing.x !== 0 || fighter.facing.z !== 0) shown.turn = turnedToward(shown.turn, facing, TURN_SPEED * elapsed);
    return shown;
  }

  /** A held part's size and fit as a matrix: grown, turned about the socket's axes, then moved along them. Made once per part. */
  private fitMatrix(part: HeldPart): Matrix {
    let matrix = this.fits.get(part);
    if (!matrix) {
      const { turn, offset } = part.fit ?? AS_MADE;
      matrix = Matrix.Compose(Vector3.One().scale(part.scale ?? 1), Quaternion.FromEulerAngles(toRadians(turn.x), toRadians(turn.y), toRadians(turn.z)), new Vector3(offset.x, offset.y, offset.z));
      this.fits.set(part, matrix);
    }
    return matrix;
  }

  private batch(mesh: Mesh, animated: boolean): InstanceBatch {
    let batch = this.batches.get(mesh);
    if (!batch) {
      batch = new InstanceBatch(mesh, { colours: animated, settings: animated });
      this.batches.set(mesh, batch);
    }
    return batch;
  }

  private body(url: string): BakedBody | null {
    const found = this.bodies.get(url);
    if (found === undefined) {
      this.bodies.set(
        url,
        this.library.get(url).then(
          (container) => {
            const body = bakeBody(url, container, this.scene, PLAYED);
            for (const part of body.parts) this.dress.body(part.mesh);
            this.bodies.set(url, body);
          },
          () => this.bodies.set(url, null),
        ),
      );
    }
    return found && !(found instanceof Promise) ? found : null;
  }

  private heldModel(url: string): HeldModel | null {
    const found = this.held.get(url);
    if (found === undefined) {
      const loading = this.library.get(url).then((container) => {
        const copy = container.instantiateModelsToScene((name) => `held ${name}`, false, { doNotInstantiate: true });
        for (const group of copy.animationGroups) group.dispose();
        // The model's root keeps its mirror in each mesh's own matrix, as it would hanging from a bone.
        const root = copy.rootNodes[0] as TransformNode;
        const rootInverse = Matrix.Invert(root.computeWorldMatrix(true));
        const meshes = root.getChildMeshes(false).filter((mesh) => mesh.getTotalVertices() > 0).map((mesh) => {
          mesh.isVisible = false;
          mesh.alwaysSelectAsActiveMesh = true;
          mesh.isPickable = false;
          this.dress.held(mesh as Mesh);
          const shared = sharedMesh(mesh as Mesh);
          return { ...shared, local: shared.world.multiply(rootInverse) };
        });
        this.held.set(url, { meshes });
      }, () => this.held.set(url, null));
      this.held.set(url, loading);
    }
    return found && !(found instanceof Promise) ? found : null;
  }
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** A fighter's turn and move, into the matrix given. */
function placementOf(turn: number, x: number, z: number, result: Matrix): Matrix {
  return Matrix.RotationYToRef(turn, result).multiplyToRef(Matrix.Translation(x, 0, z), result);
}

/** The colour a fighter's part is drawn in: its look's tint, or white where the part keeps its own colour. */
function colourOf(figure: FighterFigure, part: string): Color3 {
  const tint = figure.tints[part];
  return tint && !UNTINTED.has(part) ? Color3.FromHexString(tint) : Color3.White();
}

/** A repeatable share from 0 to 1 for a fighter, so its looping clips start at its own point. */
function spread(id: string): number {
  let hash = 0;
  for (const character of id) hash = Math.imul(hash ^ character.charCodeAt(0), 0x01000193);
  return (hash >>> 0) / 4_294_967_296;
}

/** An angle turned toward another by at most this much, the short way round. */
function turnedToward(from: number, to: number, most: number): number {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return Math.abs(difference) <= most ? to : from + Math.sign(difference) * most;
}
