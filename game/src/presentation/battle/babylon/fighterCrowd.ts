import { Color3, Matrix, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Mesh, Scene } from "@babylonjs/core";
import type { Activity, BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import type { TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { FighterFigure, HeldPart } from "../fighterFigure";
import { injuryMeshes } from "../injuredFigure";
import type { BakedBody, ClipRows } from "./bakedBody";
import { BAKE_FPS, bakeBody, shownRow, stillAt, UNTINTED } from "./bakedBody";
import type { HeldModel } from "./heldModel";
import { fitMatrix, heldModelOf } from "./heldModel";
import { InstanceBatch } from "./instanceBatch";
import type { ModelLibrary } from "./modelLibrary";
import { strikeRow } from "./strikeClip";
import { furthestStep, steppedOn, stepToStrike } from "./strikeStep";
import { strideIn, walkRow } from "./stride";
import type { Reach } from "./weaponReach";
import { reachIn } from "./weaponReach";

/** The clip each thing a fighter does plays. */
const CLIPS: Readonly<Record<Activity, string>> = { idle: "idle", walking: "walk", running: "run", striking: "attack", down: "death" };
/** The clip of a fighter whom a blow has just wounded, played while it does nothing else. */
const REELING = "hit";
/** Only these clips are baked: a body's model holds many more. */
const PLAYED = new Set([...Object.values(CLIPS), REELING]);
/** Clips that play once from their start and then hold their last frame. */
const PLAYED_ONCE = new Set([CLIPS.down, REELING]);
/** Clips that take a fighter along its way. */
const STEPPED = new Set([CLIPS.walking, CLIPS.running]);
/** Rows a second of those, twice as fine as the rest: a foot on the ground is seen to slip by up to a row. */
const RATES = new Map([...STEPPED].map((clip) => [clip, 2 * BAKE_FPS]));
/** How fast a body that goes on no feet, such as a worm, is taken to go in its walk as it was made, in metres a second. */
const FOOTLESS_SPEED = 1.6;
/** How fast a fighter turns to face a new way, in radians a second. */
const TURN_SPEED = 10;
const FLOATS_PER_MATRIX = 16;

/** Whether a fighter standing here is too far from the camera to show more than its body's simple copy. */
export type FarTest = (at: Vector3) => boolean;

const NEVER_FAR: FarTest = () => false;

/** Draws fighters' meshes with materials of its own, once each as its model loads: a body's, and what fighters hold. */
export interface FighterDress {
  body(mesh: Mesh): void;
  held(mesh: Mesh): void;
}

const AS_THE_MODEL: FighterDress = { body: () => {}, held: () => {} };

/** What a fighter shows now: its clip, when it started, where the battle has it and how far it has walked since it set off, which way it is turned, and how far it has stepped toward the one it strikes. */
interface Shown {
  clip: string;
  startedAt: number;
  /** A blow has just wounded it. */
  reels: boolean;
  offset: number;
  at: Point;
  walked: number;
  turn: number;
  step: number;
  position: Vector3;
  row: number;
}

/** Where a fighter is drawn and the frame it shows, for what is drawn on it, such as lit eyes. */
export interface FighterPose {
  readonly figure: FighterFigure;
  readonly position: Vector3;
  /** Its turn about the upright, in radians: 0 faces +Z. */
  readonly turn: number;
  /** Its turn and move together, without the model's mirror: a part's instance matrix is `world × placement × worldInverse`. */
  readonly placement: Matrix;
  /** The row of its body's animation texture shown now. */
  readonly row: number;
  readonly body: BakedBody;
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
  private readonly scratch = { place: new Matrix(), socket: new Matrix(), product: new Matrix() };
  private readonly fits = new WeakMap<HeldPart, Matrix>();
  /** How far ahead of its spot each figure strikes, worked out at its first strike. */
  private readonly reaches = new WeakMap<FighterFigure, Reach>();
  /** How far a body gets with one round of its walk or run, by the clip's rows, worked out as it first sets off. */
  private readonly strides = new WeakMap<ClipRows, number>();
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
      const body = figure ? this.body(figure) : null;
      if (!figure || !body) continue;
      this.drawFighter(fighter, figure, body, time, elapsed);
    }
    for (const id of this.shown.keys()) if (!present.has(id)) this.shown.delete(id);
    for (const batch of this.batches.values()) batch.finish();
  }

  poseOf(fighterId: BattleFighterId, figure: FighterFigure | null): FighterPose | null {
    const shown = this.shown.get(fighterId);
    const body = figure ? this.body(figure) : null;
    if (!shown || !figure || !body) return null;
    const placement = placementOf(shown.turn, shown.position.x, shown.position.z, new Matrix());
    return { figure, position: shown.position.clone(), turn: shown.turn, placement, row: shown.row, body };
  }

  /** Something happened in the battle just now: a fighter whom a blow has wounded reels, unless it falls or has something else to do, or the blow is taken back. */
  announce(event: TacticalSessionEvent): void {
    if (event.type === "wentBack") { for (const each of this.shown.values()) each.reels = false; }
    const shown = event.type === "struck" && event.wounds > 0 ? this.shown.get(event.defenderId) : undefined;
    if (!shown) return;
    shown.reels = true;
    // One still reeling from the last blow starts over.
    shown.clip = "";
  }

  /** How tall a figure stands, in metres; null while its body is loading. */
  heightOf(figure: FighterFigure): number | null {
    return this.body(figure)?.height ?? null;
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
    const reach = fighter.blow ? this.reach(figure, body) : null;
    const still = this.stillRow(shown, fighter, { body, rows, reach }, time);
    const setting = still === null ? ([rows.start, rows.end, shown.offset, rows.rate] as const) : stillAt(still);
    shown.row = still ?? shownRow(time, rows, shown.offset);
    shown.step = fighter.blow && reach ? this.strikingStep(shown, fighter, reach, shown.row - rows.start, { timeLeft: fighter.blow.endsAt - time, elapsed }) : steppedOn(shown.step, 0, 0, elapsed);
    shown.position.set(fighter.at.x + Math.sin(shown.turn) * shown.step, 0, fighter.at.z + Math.cos(shown.turn) * shown.step);
    const place = placementOf(shown.turn, shown.position.x, shown.position.z, this.scratch.place);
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
      this.fit(part, held).multiplyToRef(this.scratch.socket, this.scratch.socket);
      for (const mesh of held.meshes) {
        mesh.local.multiplyToRef(this.scratch.socket, this.scratch.product);
        this.scratch.product.multiplyToRef(place, this.scratch.product);
        this.batch(mesh.mesh, false).add(this.scratch.product.multiply(mesh.worldInverse));
      }
    }
  }

  /** Keeps track of what a fighter shows: a new clip starts from its first frame, and the fighter turns smoothly. */
  private follow(fighter: BattleFighter, body: BakedBody, time: number, elapsed: number): Shown {
    const facing = Math.atan2(fighter.facing.x, fighter.facing.z);
    let shown = this.shown.get(fighter.id);
    if (!shown) {
      shown = { clip: "", startedAt: time, reels: false, offset: 0, at: fighter.at, walked: 0, turn: facing, step: 0, position: new Vector3(), row: 0 };
      this.shown.set(fighter.id, shown);
    }
    const reeling = body.clips.get(REELING);
    const over = shown.clip === REELING && shown.row === reeling?.end;
    shown.reels &&= fighter.activity === "idle" && reeling !== undefined && !over;
    const clip = shown.reels ? REELING : clipFor(fighter.activity, body);
    if (shown.clip !== clip) {
      const rows = body.clips.get(clip);
      shown.clip = clip;
      shown.startedAt = time;
      shown.walked = 0;
      // Looping clips start anywhere, so fighters doing the same thing don't move as one.
      shown.offset = rows ? spread(fighter.id) * (rows.end - rows.start) : 0;
    }
    shown.walked += Math.hypot(fighter.at.x - shown.at.x, fighter.at.z - shown.at.z);
    shown.at = fighter.at;
    if (fighter.facing.x !== 0 || fighter.facing.z !== 0) shown.turn = turnedToward(shown.turn, facing, TURN_SPEED * elapsed);
    return shown;
  }

  /** The one row a fighter shows now, where the battle says which: a strike's by its blow, a walk's or a run's by how far it has got, and a clip that is played once by when it started, staying on its last. Null for a clip that loops by itself. */
  private stillRow(shown: Shown, { blow }: BattleFighter, { body, rows, reach }: { readonly body: BakedBody; readonly rows: ClipRows; readonly reach: Reach | null }, time: number): number | null {
    if (blow && reach) return strikeRow(blow, time, rows, reach);
    if (STEPPED.has(shown.clip)) return walkRow(shown.walked, this.stride(body, rows), rows, shown.offset / (rows.end - rows.start));
    return PLAYED_ONCE.has(shown.clip) ? Math.min(rows.end, rows.start + Math.floor((time - shown.startedAt) * rows.rate)) : null;
  }

  /** How far toward the one it strikes a fighter stands, or back from it, so that what it holds lands there; it is back on its spot by the strike's end. */
  private strikingStep(shown: Shown, fighter: BattleFighter, reach: Reach, row: number, { timeLeft, elapsed }: { readonly timeLeft: number; readonly elapsed: number }): number {
    const distance = Math.hypot(fighter.facing.x, fighter.facing.z);
    const smooth = steppedOn(shown.step, stepToStrike(distance, reach.furthest), timeLeft, elapsed);
    // However long a weapon is and however soon it swings, it never comes out behind the target.
    return Math.min(smooth, furthestStep(distance, reach.byRow[row] ?? 0));
  }

  /** How far ahead of its spot a figure reaches as it strikes, counting only what it holds that has loaded. */
  private reach(figure: FighterFigure, body: BakedBody): Reach {
    const known = this.reaches.get(figure);
    if (known !== undefined) return known;
    const held = figure.held.flatMap((part) => {
      const model = this.heldModel(part.model);
      return model ? [{ bone: part.bone, corners: model.corners.map((corner) => Vector3.TransformCoordinates(corner, this.fit(part, model))) }] : [];
    });
    const reach = reachIn(body, CLIPS.striking, held);
    if (!this.loading) this.reaches.set(figure, reach);
    return reach;
  }

  /** How far a body gets with one round of its walk or run. */
  private stride(body: BakedBody, rows: ClipRows): number {
    let stride = this.strides.get(rows);
    if (stride === undefined) {
      stride = strideIn(body.joints, rows) ?? (FOOTLESS_SPEED * (rows.end - rows.start)) / rows.rate;
      this.strides.set(rows, stride);
    }
    return stride;
  }

  /** A held part's size and fit, made once per part. */
  private fit(part: HeldPart, model: HeldModel): Matrix {
    let matrix = this.fits.get(part);
    if (!matrix) {
      matrix = fitMatrix(part, model.length);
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

  private body(figure: FighterFigure): BakedBody | null {
    const { body: url } = figure;
    const found = this.bodies.get(url);
    if (found === undefined) {
      this.bodies.set(
        url,
        this.library.get(url).then(
          (container) => {
            const body = bakeBody(url, container, this.scene, PLAYED, { rates: RATES, leftOut: injuryMeshes(figure) });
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
      const loading = this.library.get(url).then(
        (container) => this.held.set(url, heldModelOf(container, (mesh) => this.dress.held(mesh))),
        () => this.held.set(url, null),
      );
      this.held.set(url, loading);
    }
    return found && !(found instanceof Promise) ? found : null;
  }
}

/** The clip a body plays for what its fighter does: one that never learned to run walks faster. */
function clipFor(activity: Activity, body: BakedBody): string {
  const clip = CLIPS[activity];
  return clip === CLIPS.running && !body.clips.has(clip) ? CLIPS.walking : clip;
}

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
