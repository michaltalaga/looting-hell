import { Color3, Matrix, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Mesh, Scene } from "@babylonjs/core";
import type { Activity, BattleFighter, BattleFighterId, BattleState } from "../../../domain/battle/battleState";
import { isStanding, lyingIn } from "../../../domain/battle/battleState";
import type { Board } from "../../../domain/battle/board";
import type { Point } from "../../../domain/battle/point";
import { heightOf, metresBetween } from "../../../domain/battle/point";
import { riseAt } from "../../../domain/battle/storeys";
import type { TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { StageFrame } from "../boardStage";
import type { FighterFigure, HeldPart } from "../fighterFigure";
import { GROUND_IN_VIEW } from "../storeysInView";
import { injuryMeshes } from "../injuredFigure";
import { fractionOf } from "../fraction";
import { TURN_SPEED, turnedToward } from "../turning";
import type { BakedBody, ClipRows } from "./bakedBody";
import { bakeBody, showing, UNTINTED } from "./bakedBody";
import { bodyPointsOf } from "./bodyPoints";
import { ASIDE, BitByBit, IN_A_HURRY } from "./bitByBit";
import type { Fall } from "./falls";
import { FALLS, FallenBodies, goneBy } from "./falls";
import type { HeldModel } from "./heldModel";
import { fitMatrix, heldModelOf } from "./heldModel";
import { InstanceBatch } from "./instanceBatch";
import type { ModelLibrary } from "./modelLibrary";
import { Flights } from "./shots/flights";
import type { Loosed } from "./shots/loosed";
import { mouthOf } from "./shots/loosed";
import type { Puff } from "./shots/powder";
import { paceOf, roundLasts, roundRow, STANDING, STANDING_RATES, standingRound } from "./standing";
import { strikeRow } from "./strikeClip";
import { furthestStep, steppedOn, stepToStrike } from "./strikeStep";
import { STEPS_RATE, Strides, walkRow } from "./stride";
import type { Reach } from "./weaponReach";
import { isLoaded, reachIn } from "./weaponReach";

/** The clip each thing a fighter does plays; one who goes down has a fall picked for it. */
const CLIPS: Readonly<Record<Exclude<Activity, "down">, string>> = { idle: "idle", walking: "walk", running: "run", striking: "attack" };
/** The clip of a fighter whom a blow has just wounded, played while it does nothing else. */
const REELING = "hit";
/** The clip of a fighter who has just shot with what must be loaded again, played while it does nothing else. */
const LOADING = "reload";
/** Only these clips are baked: a body's model holds many more. */
const PLAYED = new Set([...Object.values(CLIPS), ...FALLS, ...STANDING, REELING, LOADING]);
/** Clips that play once from their start and then hold their last frame. */
const PLAYED_ONCE = new Set([...FALLS, REELING, LOADING]);
/** Clips that take a fighter along its way. */
const STEPPED = new Set([CLIPS.walking, CLIPS.running]);
const RATES = new Map([...STANDING_RATES, ...[...STEPPED].map((clip) => [clip, STEPS_RATE] as const)]);
const FLOATS_PER_MATRIX = 16;
const FLOATS_PER_POINT = 3;
/** About so many of a body's points are enough to say what outline it has. */
const OUTLINED_BY = 400;
/** How high up its target a missile hits, as a share of how tall that is. */
const CHEST = 0.7;
/** One who hasn't gone down is neither turned nor thrown by a fall. */
const UPRIGHT: Pick<Fall, "turn" | "thrown"> = { turn: 0, thrown: { x: 0, z: 0 } };
const LEVEL: Point = { x: 0, z: 0 };
/** A board with nothing on it to fall against, or to be shot at. */
const BARE: FightingGround = { obstacles: [], floors: [], stairs: [] };

/** Whether a fighter standing here is too far from the camera to show more than its body's simple copy. */
export type FarTest = (at: Vector3) => boolean;

const NEVER_FAR: FarTest = () => false;

/** Draws fighters' meshes with materials of its own, once each as its model loads: a body's, and what fighters hold. */
export interface FighterDress {
  body(mesh: Mesh): void;
  held(mesh: Mesh): void;
}

const AS_THE_MODEL: FighterDress = { body: () => {}, held: () => {} };

/** What stands on a board and what storeys its houses have. */
type FightingGround = Pick<Board, "obstacles" | "floors" | "stairs">;

/** What drawing fighters takes of the battle and its view beside themselves: who fell before whom, the board they are on, and which spots of it are in view. */
export interface CrowdPlace {
  readonly fallen?: BattleState["fallen"];
  readonly board?: FightingGround;
  readonly shows?: (at: Point) => boolean;
}

/** What a fighter shows now: its clip, when it started and how many seconds into it that was, where the battle has it and how far it has walked since it set off, which way it is turned, how much further as it falls, how much it leans with the stairs it falls on, and how far it has stepped toward the one it strikes. */
interface Shown {
  clip: string;
  startedAt: number;
  /** A blow has just wounded it. */
  reels: boolean;
  /** It has shot, and has yet to load again. */
  unloaded: boolean;
  headStart: number;
  at: Point;
  walked: number;
  turn: number;
  falling: number;
  leaning: Point;
  step: number;
  position: Vector3;
  row: number;
  /** When the shot it last fired left, on the battle's clock. */
  shotAt: number | null;
  /** What it holds, as last drawn. */
  inHand: readonly InHand[];
}

/** Something a fighter holds, where it is on the board: its own axes, as it is made, taken there. */
interface InHand {
  readonly part: HeldPart;
  readonly model: HeldModel;
  readonly placed: Matrix;
}

/** A fighter with what it does: the battle says what, and once it goes down, how it falls is picked for it. Where it is on stairs, `rise` says how much higher they get with each metre over the board. */
interface Doing {
  readonly fighter: BattleFighter;
  readonly fall: Fall | undefined;
  readonly rise: Point;
  readonly isInView: boolean;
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
  private readonly strides = new Strides();
  private readonly fallen = new FallenBodies();
  /** Making bodies ready takes a tenth of a second or two each. */
  private readonly work = new BitByBit();
  /** Whom the last picture was to show. */
  private wanted: readonly FighterFigure[] = [];
  private lastTime = 0;
  private left: Loosed[] = [];
  private readonly flights = new Flights();

  constructor(scene: Scene, library: ModelLibrary, isFar: FarTest = NEVER_FAR, dress: FighterDress = AS_THE_MODEL) {
    this.scene = scene;
    this.library = library;
    this.isFar = isFar;
    this.dress = dress;
  }

  /** What has left fighters' weapons since the picture before the last. */
  get loosed(): readonly Loosed[] {
    return this.left;
  }

  /** The streaks that arrows and bolts leave in the air at this moment. */
  wakes(time: number): readonly Puff[] {
    return this.flights.wakes(time);
  }

  /** Draws every fighter in view where the battle has it at this time; models load the first time they are needed. */
  draw(fighters: readonly BattleFighter[], figureOf: (fighter: BattleFighter) => FighterFigure | null, time: number, { fallen = [], board = BARE, shows = GROUND_IN_VIEW.shows }: CrowdPlace = {}): void {
    const elapsed = Math.max(0, time - this.lastTime);
    this.lastTime = time;
    this.left = [];
    for (const batch of this.batches.values()) batch.begin();
    const present = new Set<BattleFighterId>();
    const wanted = new Set<FighterFigure>();
    this.fallen.follow(lyingIn({ fighters, fallen }), (fighter) => this.bodyToFall(figureOf(fighter)), board);
    for (const fighter of fighters) {
      present.add(fighter.id);
      const figure = figureOf(fighter);
      if (figure) {
        wanted.add(figure);
        this.askFor(figure);
      }
      const body = figure ? this.body(figure) : null;
      const fall = this.fallen.fallOf(fighter.id);
      if (!figure || !body || (!isStanding(fighter) && !fall)) continue;
      this.drawFighter({ fighter, fall, rise: riseAt(board.stairs, fighter.at), isInView: shows(fighter.at) }, figure, body, time, elapsed);
    }
    for (const id of this.shown.keys()) if (!present.has(id)) this.shown.delete(id);
    for (const fighter of fighters) this.shoot(fighter, fighters.find(({ id }) => id === fighter.blow?.targetId), figureOf, time);
    for (const { part, placed } of this.flights.at(time, board)) if (shows(placed.getTranslation())) this.drawThing(this.heldModel(part.model), placed);
    for (const batch of this.batches.values()) batch.finish();
    this.wanted = [...wanted];
  }

  /**
   * Goes on making fighters ready, once a frame: a little beside a picture that moves, more `inAHurry`. Those drawn last come
   * first, then these, who may come among them later, so that nobody is waited for then.
   */
  makeReady(expected: readonly FighterFigure[], inAHurry: boolean): void {
    for (const figure of expected) this.askFor(figure);
    this.work.goOn(inAHurry ? IN_A_HURRY : ASIDE, new Set(this.wanted.map(({ body }) => body)));
  }

  poseOf(fighterId: BattleFighterId, figure: FighterFigure | null): FighterPose | null {
    const shown = this.shown.get(fighterId);
    const body = figure ? this.body(figure) : null;
    if (!shown || !figure || !body) return null;
    const placement = placementOf(shown, new Matrix());
    return { figure, position: shown.position.clone(), turn: turnOf(shown), placement, row: shown.row, body };
  }

  /** Points all over a fighter's flesh and clothes as they were last drawn, on the board; none while they aren't drawn. */
  pointsOver(fighterId: BattleFighterId, figure: FighterFigure | null): readonly Vector3[] {
    const pose = this.poseOf(fighterId, figure);
    if (!pose) return [];
    const { body, row, placement } = pose;
    const flesh = bodyPointsOf(body, pose.figure.show).as(body.rows.read(row));
    const points = flesh.length / FLOATS_PER_POINT;
    const every = Math.max(1, Math.floor(points / OUTLINED_BY));
    return Array.from({ length: Math.ceil(points / every) }, (_, index) => Vector3.TransformCoordinates(Vector3.FromArray(flesh, index * every * FLOATS_PER_POINT), placement));
  }

  /** Something happened in the battle just now: a fighter whom a blow has wounded reels, unless it falls or has something else to do, or the blow is taken back. */
  announce(event: TacticalSessionEvent): void {
    if (event.type === "wentBack") {
      for (const each of this.shown.values()) each.reels = each.unloaded = false;
      this.flights.clear();
    }
    if (event.type !== "struck" || event.wounds === 0) return;
    this.flights.wounded(event.attackerId);
    const shown = this.shown.get(event.defenderId);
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

  /** Whether anybody whom the last picture was to show, or what they hold, isn't ready yet. */
  get loading(): boolean {
    return this.wanted.some((figure) => this.lacks(figure));
  }

  get casters(): readonly AbstractMesh[] {
    return [...this.batches.keys()];
  }

  /** Whether a figure's body or anything it holds isn't ready yet. One that couldn't be read never will be, and isn't waited for. */
  lacks({ body, held }: FighterFigure): boolean {
    const isComing = (state: unknown) => state === undefined || state instanceof Promise;
    return isComing(this.bodies.get(body)) || held.some(({ model }) => isComing(this.held.get(model)));
  }

  /** Resolves once every model asked for so far has loaded (or failed to), all of them made ready at once. */
  async settled(): Promise<void> {
    const coming = [...this.bodies, ...this.held].flatMap(([url, state]) => (state instanceof Promise ? [{ url, state }] : []));
    await Promise.allSettled(coming.map(({ url }) => this.library.get(url)));
    this.work.finish();
    await Promise.allSettled(coming.map(({ state }) => state));
  }

  dispose(): void {
    this.work.drop();
    for (const batch of this.batches.values()) batch.mesh.dispose();
    this.batches.clear();
  }

  /** Moves a fighter on, and draws it if it is in view. */
  private drawFighter(doing: Doing, figure: FighterFigure, body: BakedBody, time: number, elapsed: number): void {
    const { fighter, fall, rise, isInView } = doing;
    const shown = this.follow(doing, body, time, elapsed);
    const rows = body.clips.get(shown.clip) ?? body.clips.values().next().value;
    if (!rows) return;
    const reach = fighter.blow ? this.reach(figure, body) : null;
    shown.row = this.row(shown, fighter, { body, rows, reach }, time);
    const { turn, thrown } = fall ?? UPRIGHT;
    const gone = fall ? goneBy((shown.row - rows.start) / (rows.end - rows.start)) : 0;
    shown.falling = turn * gone;
    shown.leaning = { x: rise.x * gone, z: rise.z * gone };
    const setting = showing(shown.row);
    shown.step = fighter.blow && reach ? this.strikingStep(shown, fighter, reach, shown.row - rows.start, { timeLeft: fighter.blow.endsAt - time, elapsed }) : steppedOn(shown.step, 0, 0, elapsed);
    const [x, z] = [Math.sin(shown.turn) * shown.step + thrown.x * gone, Math.cos(shown.turn) * shown.step + thrown.z * gone];
    shown.position.set(fighter.at.x + x, heightOf(fighter.at) + x * rise.x + z * rise.z, fighter.at.z + z);
    const place = placementOf(shown, this.scratch.place);
    const far = this.isFar(shown.position);
    for (const part of isInView ? body.parts : []) {
      if (!figure.show.includes(part.name)) continue;
      const drawn = far && part.far ? part.far : part;
      this.batch(drawn.mesh, true).add(drawn.world.multiply(place).multiply(drawn.worldInverse), colourOf(figure, part.name), setting);
    }
    const inHand = this.inHand(figure, body, shown.row, place);
    const loaded = inHand.find(({ part }) => part.loaded);
    for (const { part, model, placed } of isInView ? inHand : []) {
      // Its string goes to the tail of what lies on it.
      const pulled = loaded && !part.loaded ? model.string?.pulledTo(Vector3.TransformCoordinates(loaded.placed.getTranslation(), Matrix.Invert(placed))) : undefined;
      this.drawThing(model, placed, pulled);
    }
    // What was about to be shot is remembered from the last picture it was in.
    shown.inHand = loaded || !fighter.blow ? inHand : [...inHand, ...shown.inHand.filter(({ part }) => part.loaded)];
  }

  /** What a fighter holds as it is drawn in this row of its body's moves, leaving out what is put away. */
  private inHand(figure: FighterFigure, body: BakedBody, row: number, place: Matrix): readonly InHand[] {
    return figure.held.flatMap((part): InHand[] => {
      const model = this.heldModel(part.model);
      const socket = body.sockets.get(part.bone);
      if (!model || !socket || (part.loaded && !isLoaded(body, part.bone, row))) return [];
      Matrix.FromArrayToRef(socket, row * FLOATS_PER_MATRIX, this.scratch.socket);
      // The part's size and fit, in the socket's own axes, come between the part and the socket.
      return [{ part, model, placed: this.fit(part, model).multiply(this.scratch.socket).multiply(place) }];
    });
  }

  /** Draws something held or shot here, its meshes placed in it as made unless said otherwise. */
  private drawThing(model: HeldModel | null, placed: Matrix, places?: readonly Matrix[]): void {
    for (const [index, { mesh, local, worldInverse }] of (model?.meshes ?? []).entries()) {
      (places?.[index] ?? local).multiplyToRef(placed, this.scratch.product);
      this.batch(mesh, false).add(this.scratch.product.multiply(worldInverse));
    }
  }

  /** Notes a shot as it leaves the weapon, and lets an arrow or a bolt fly to its target. */
  private shoot({ id, blow, facing }: BattleFighter, target: BattleFighter | undefined, figureOf: (fighter: BattleFighter) => FighterFigure | null, time: number): void {
    const shown = this.shown.get(id);
    if (!shown || !blow?.shot || time < blow.shot.leavesAt || shown.shotAt === blow.shot.leavesAt) return;
    const { missile, leavesAt } = blow.shot;
    shown.shotAt = leavesAt;
    shown.unloaded = true;
    const way = new Vector3(facing.x, 0, facing.z).normalize();
    const from = mouthOf(shown.inHand.filter(({ part }) => !part.loaded).map(({ model, placed }) => ({ corners: model.corners, placed })), way);
    if (from) this.left.push({ missile, from, way });
    const loaded = shown.inHand.find(({ part }) => part.loaded);
    const figure = target && figureOf(target);
    if (!loaded || !target || !figure) return;
    const head = Vector3.TransformCoordinates(new Vector3(0, loaded.model.length, 0), loaded.placed);
    const chest = new Vector3(target.at.x, heightOf(target.at) + (this.heightOf(figure) ?? 0) * CHEST, target.at.z);
    this.flights.loose({ shooterId: id, part: loaded.part, tail: loaded.placed.getTranslation(), head, target: chest, leavesAt, landsAt: blow.landsAt });
  }

  /** Keeps track of what a fighter shows: a new clip starts from its first frame, and the fighter turns smoothly. */
  private follow({ fighter, fall }: Doing, body: BakedBody, time: number, elapsed: number): Shown {
    const facing = Math.atan2(fighter.facing.x, fighter.facing.z);
    let shown = this.shown.get(fighter.id);
    const isNew = shown === undefined;
    if (!shown) {
      shown = { clip: "", startedAt: time, reels: false, unloaded: false, headStart: 0, at: fighter.at, walked: 0, turn: facing, falling: 0, leaning: LEVEL, step: 0, position: new Vector3(), row: 0, shotAt: null, inHand: [] };
      this.shown.set(fighter.id, shown);
    }
    const isOver = (clip: string) => shown.clip === clip && shown.row === body.clips.get(clip)?.end;
    shown.reels &&= fighter.activity === "idle" && body.clips.has(REELING) && !isOver(REELING);
    // One who has something else to do first is taken to load on the way.
    shown.unloaded &&= (fighter.activity === "idle" || fighter.blow !== null) && body.clips.has(LOADING) && !isOver(LOADING);
    const clip = shown.reels ? REELING : shown.unloaded && fighter.activity === "idle" ? LOADING : clipFor(fighter, fall, body);
    if (shown.clip !== clip) {
      shown.clip = clip;
      // One who had fallen before it was first drawn lies there already.
      shown.startedAt = isNew && fall ? Number.NEGATIVE_INFINITY : time;
      shown.walked = 0;
      // All who are there from the start are each at a moment of their own. Later, one stands as the blow it struck has left it.
      shown.headStart = isNew ? fractionOf(fighter.id) * roundLasts(standingRound(body.clips)) : 0;
    }
    shown.walked += metresBetween(fighter.at, shown.at);
    shown.at = fighter.at;
    if (fighter.facing.x !== 0 || fighter.facing.z !== 0) shown.turn = turnedToward(shown.turn, facing, TURN_SPEED * elapsed);
    return shown;
  }

  /** The row a fighter shows now: a strike's by its blow, a walk's or a run's by how far it has got, that of a clip played once by when it started, staying on its last, and one who stands about by how long it has. */
  private row(shown: Shown, { id, blow }: BattleFighter, { body, rows, reach }: { readonly body: BakedBody; readonly rows: ClipRows; readonly reach: Reach | null }, time: number): number {
    if (blow && reach) return strikeRow(blow, time, rows, reach);
    if (STEPPED.has(shown.clip)) return walkRow(shown.walked, this.strides.of(body, rows), rows, fractionOf(id));
    const seconds = time - shown.startedAt;
    if (PLAYED_ONCE.has(shown.clip)) return Math.min(rows.end, rows.start + Math.floor(seconds * rows.rate));
    return roundRow(standingRound(body.clips), shown.headStart + seconds * paceOf(id));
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
    const held = figure.held.filter(({ loaded }) => !loaded).flatMap((part) => {
      const model = this.heldModel(part.model);
      return model ? [{ bone: part.bone, corners: model.corners.map((corner) => Vector3.TransformCoordinates(corner, this.fit(part, model))) }] : [];
    });
    const reach = reachIn(body, CLIPS.striking, held, figure.held.find(({ loaded }) => loaded)?.bone);
    if (!this.lacks(figure)) this.reaches.set(figure, reach);
    return reach;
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

  /** Has a figure's body and what it holds loaded, unless they are already. */
  private askFor(figure: FighterFigure): void {
    this.body(figure);
    for (const { model } of figure.held) this.heldModel(model);
  }

  /** The body somebody falls with: null while it is on its way, undefined where there is none to wait for. */
  private bodyToFall(figure: FighterFigure | null): BakedBody | null | undefined {
    if (!figure || this.bodies.get(figure.body) === null) return undefined;
    return this.body(figure);
  }

  private body(figure: FighterFigure): BakedBody | null {
    const { body: url } = figure;
    const found = this.bodies.get(url);
    if (found === undefined) {
      this.bodies.set(
        url,
        this.library.get(url).then(
          async (container) => {
            const body = await this.work.add(url, bakeBody(url, container, this.scene, PLAYED, { rates: RATES, leftOut: injuryMeshes(figure) }));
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

/** Points all over a fighter as the crowd drew them in this frame; none for one it hasn't drawn. */
export function pointsOver(crowd: FighterCrowd, fighterId: BattleFighterId, frame: Pick<StageFrame, "state" | "figureOf"> | null): readonly Vector3[] {
  const fighter = frame?.state.fighters.find(({ id }) => id === fighterId);
  return frame && fighter ? crowd.pointsOver(fighterId, frame.figureOf(fighter)) : [];
}

/** Which way a fighter is turned as it is drawn. */
function turnOf({ turn, falling }: Shown): number {
  return turn + falling;
}

/** The clip a body plays for what its fighter does: one that never learned to run walks faster. */
function clipFor({ activity }: BattleFighter, fall: Fall | undefined, body: BakedBody): string {
  if (activity === "down") return fall?.clip ?? "";
  const clip = CLIPS[activity];
  return clip === CLIPS.running && !body.clips.has(clip) ? CLIPS.walking : clip;
}

/** A fighter's turn, how it leans with the stairs it has fallen on, and its move, into the matrix given. */
function placementOf(shown: Shown, result: Matrix): Matrix {
  const { leaning: { x, z }, position } = shown;
  Matrix.RotationYToRef(turnOf(shown), result);
  // Round what lies level on the slope, by as much as it is steep.
  if (x !== 0 || z !== 0) result.multiplyToRef(Matrix.RotationAxis(new Vector3(-z, 0, x).normalize(), Math.atan(Math.hypot(x, z))), result);
  return result.multiplyToRef(Matrix.Translation(position.x, position.y, position.z), result);
}

/** The colour a fighter's part is drawn in: its look's tint, or white where the part keeps its own colour. */
function colourOf(figure: FighterFigure, part: string): Color3 {
  const tint = figure.tints[part];
  return tint && !UNTINTED.has(part) ? Color3.FromHexString(tint) : Color3.White();
}
