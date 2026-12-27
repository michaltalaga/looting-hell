import { eased, shareOf, within } from "../../../domain/shares";
import type { GroundPoint, Standing } from "../road/ground";
import { turnToward, wayOf } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Stance } from "./performer";
import type { RoundedWay } from "./roundedWay";
import type { Track } from "./takingTurns";
import { LOOKS } from "./takingTurns";
import { standing } from "./walking";

/** The two who carry a stretcher: one goes before it, one after. */
export interface Bearers<T> {
  readonly front: T;
  readonly rear: T;
}
type Bearer = keyof Bearers<unknown>;

/** How a bearer walks: how far a round of their steps gets them, in metres, and how far through it, from 0 to 1, their feet are nearest to where they are as they stand. */
export interface Steps {
  readonly stride: number;
  readonly settles: number;
}

/** Somebody who is carried: the dead lie limp. */
export interface Carried {
  readonly id: string;
  readonly isDead: boolean;
}

/** Where a stretcher goes. */
export interface Route {
  /** The way of the bearer in front. */
  readonly way: RoundedWay;
  /** How far along it they set off. */
  readonly from: number;
  /** How far along it they wait until they are let through; null where nobody has to. */
  readonly waitsAt: number | null;
  /** How far they step aside from the way's end, in metres: more than 0 to their own left, less to their right. */
  readonly aside: number;
  /** Whether the stretcher is let down into a grave there. */
  readonly buries: boolean;
  /** Whether it stands on the ground at first, and they take it up from there, or else have it in their hands already. */
  readonly takesUp: boolean;
}

/** How far along which way a stretcher has come already. */
export type Gone = Pick<Route, "way"> & { readonly along: number };

/** A stretcher as it is now: in the bearers' hands, or where it was set down. */
export interface Litter extends Bearers<string> {
  /** Who lies on it as it moves; null once it has been set down for good, and whoever lies there is their own master. */
  readonly carries: string | null;
  /** How firmly they have hold of it, from 0, once it stands on the ground, to 1. */
  readonly held: number;
  /** Its middle, on the ground; it faces the way it was carried. */
  readonly at: Standing;
  /** How deep it has gone down into the ground, in metres. */
  readonly sunk: number;
  /** How far up to the bearers' hands the ropes reach that it is let down by, from 0, where there are none, to 1. */
  readonly roped: number;
}

/** How far before the stretcher's middle the one goes, and how far behind it the other, in metres. The moves and the stretcher's model are made for that. */
export const FROM_ITS_MIDDLE: Bearers<number> = { front: 1.25, rear: 1.33 };
/** How far the bearers are apart. */
export const APART = FROM_ITS_MIDDLE.front + FROM_ITS_MIDDLE.rear;
/** Whoever is carried lies this far from the stretcher's middle toward their own feet, and this high over the ground it stands on, in metres. */
export const LIES = { aside: 0.12, high: 0.29 } as const;
/** How high they lie while they are carried, in metres. */
const CARRIED_HIGH = 0.8;
/** How many rounds of steps the shorter-legged of the two takes in a second, and how fast they get up to that pace and stop for whoever crosses their way, in metres a second squared. */
const PACE = { rounds: 1.1, builds: 1.1, stops: 1.8 } as const;
/** Round a bend they go no faster than turns the stretcher by so much in a second, in degrees. A way is looked at for bends every so many metres. */
const BENDS = { turns: 48, every: 0.2 } as const;
/** Whoever keeps clear of a stretcher does so of these places, as shares of the way from the bearer in front to the one behind. */
const BETWEEN_THEM = [0, 0.2, 0.4, 0.6, 0.8, 1] as const;
/** Nearer to where they stop than this, in metres, they are there. */
const THERE = 0.004;
/** How far a round of steps aside gets them, in metres, as the move was made, and how long each takes, in seconds. */
const ASIDE = { step: 0.45, lasts: 1.3 } as const;
/** How long they take to bend down to a stretcher and to lift it, how long to set it down, how long it takes to go down into a grave, and how long they take to stand up again, in seconds. */
const TAKES = { bending: 1.4, lifting: 1.7, lowering: 1.7, sinking: 3.4, rising: 1.4 } as const;
/** Their hands come down to their sides for so long, in seconds, before they take up what they hold: it would swing round with their arms. */
const HANDS_COME_DOWN = 0.4;
/** From when on, as a share of setting it down, the stretcher stands by itself; until then, as they lift it. */
const LETS_GO = 0.8;
/** The ropes it went down by fall in after it within so many seconds. */
const ROPES_FALL = 0.45;
/** How deep it goes down into a grave, in metres: onto the floor of the hole's model. */
export const GRAVE_DEEP = 0.93;

/** How the dead lie, and what the wounded do on their way. */
const LIMP: Pose = { clip: "go-limp", at: 1, holds: false, raised: 0 };
const CLINGS = "cling";

/** The moves of whoever is carried. */
export const liesIn = (isDead: boolean): readonly string[] => (isDead ? [LIMP.clip] : [CLINGS, POSES.lie.clip]);

/** How far along the way the one in front is, and how fast, in metres and in metres a second. */
interface Progress {
  readonly along: number;
  readonly speed: number;
}

/** What the two do, one after another. */
type Doing = "bend" | "lift" | "walk" | "aside" | "lower" | "sink" | "rise" | "stand";

/** The moves one of the two needs for it all: how they stand and walk with it, how they step aside, and how they set it down. */
export function movesOf(bearer: Bearer): Readonly<Record<"standing" | "walking" | "aside" | "lowering", string>> & { readonly all: readonly string[] } {
  const standing = `bear-${bearer}`;
  const moves = { standing, walking: `${standing}-walk`, aside: `${standing}-aside`, lowering: `${standing}-lower` };
  return { ...moves, all: Object.values(moves) };
}
/** The moves that take them along their way. */
export const BEARERS_WALKS: readonly string[] = [movesOf("front").walking, movesOf("rear").walking];

/**
 * One stretcher, from where its bearers take it up or set off with it until it stands on the ground, or has gone down into
 * a grave, and they are on their feet again. The two are held apart by it, so they go one way at one pace, whoever they
 * are; it draws nothing.
 */
export class Carrying {
  readonly carried: Carried;
  readonly bearers: Bearers<string>;
  private route: Route;
  private readonly steps: Bearers<Steps>;
  /** How fast they may go every so many metres of the way, so that they are slow enough at each bend ahead. */
  private bends: readonly number[];
  private progress: Progress;
  private waitsAt: number | null;
  private yields: boolean;
  private doing: Doing;
  /** For how long they have been doing it, in seconds. */
  private since = 0;

  constructor(carried: Carried, bearers: Bearers<string>, route: Route, steps: Bearers<Steps>) {
    this.carried = carried;
    this.bearers = bearers;
    this.route = route;
    this.steps = steps;
    this.bends = speedsAlong(route.way);
    this.progress = { along: route.from, speed: 0 };
    this.waitsAt = route.waitsAt;
    this.doing = route.takesUp ? "bend" : "walk";
    this.yields = route.takesUp;
  }

  /** Whether there is a place on the way where they are to wait until they are let through. */
  get isHeldUp(): boolean {
    return this.waitsAt !== null;
  }

  /** Lets them go on past where they were to wait. */
  letThrough(): void {
    this.waitsAt = null;
  }

  /** How far along their way they have come; null once they are there. */
  get soFar(): Gone | null {
    return this.isThere ? null : { way: this.route.way, along: this.along };
  }

  /** Whether they stand still on their way. */
  get isStopped(): boolean {
    return this.doing === "walk" && this.progress.speed === 0;
  }

  /** Has them go on by another way, which is the same up to where they are. Their steps are counted to where they are to wait, and from there to the end, so past there it is only for those who stand still. */
  turnTo(route: Route): void {
    if (route.way === this.route.way) return;
    const waitsAt = this.isHeldUp && route.waitsAt !== null ? Math.max(this.along, route.waitsAt) : this.route.waitsAt;
    this.route = { ...route, from: this.route.from, waitsAt };
    this.bends = speedsAlong(route.way);
    if (this.isHeldUp) this.waitsAt = waitsAt;
  }

  /** Whether they stop where they are, or have stopped, for whoever crosses their way. Those who take the stretcher up stand there with it until they are told to go on. */
  get isYielding(): boolean {
    return this.yields;
  }

  /** Has them stop where they are, or go on again. */
  giveWay(yields: boolean): void {
    this.yields = yields;
  }

  /** Where they stand, or are going to, for a while: from the one behind to the one in front. Those who stop for somebody stand where they stop, and then where they are to wait. None while they go by. */
  get stands(): readonly { readonly from: GroundPoint; readonly to: GroundPoint }[] {
    if (this.isThere) {
      const left = this.route.aside - this.stepped;
      return [{ from: aside(this.placeOf("rear"), left), to: aside(this.placeOf("front"), left) }];
    }
    const { along, speed } = this.progress;
    const stops = this.yields ? [Math.min(this.stop, along + speed ** 2 / (2 * PACE.stops))] : [];
    const waits = this.waitsAt === null || stops.some((at) => this.stopsAt(at)) ? [] : [this.waitsAt];
    return [...stops, ...waits].map((at) => ({ from: this.placeOf("rear", at), to: this.placeOf("front", at) }));
  }

  private get along(): number {
    return this.progress.along;
  }

  /** How far they have come, in metres. */
  get gone(): number {
    return this.along - this.route.from;
  }

  /** Whether they have come to the end of the way. */
  get isThere(): boolean {
    return this.doing !== "walk" && !this.isTakenUp;
  }

  /** Whether they are still taking the stretcher up. */
  private get isTakenUp(): boolean {
    return this.doing === "bend" || this.doing === "lift";
  }

  /** Whether whoever they carried lies where they were to be brought, in the grave or on the ground. */
  get isDown(): boolean {
    return this.doing === "rise" || this.doing === "stand";
  }

  /** Whether the bearers have nothing more to do. */
  get isOver(): boolean {
    return this.doing === "stand" && this.since >= HANDS_COME_DOWN;
  }

  /** Where the bearers and what is between them will be, for so many looks: at most from now until they are done, or have to wait. Those who stop for somebody stay where they stop, but for how it would be if they were to `goOn`, or were `letThrough` where they wait. */
  ahead(looks = Infinity, as: "they are" | "goOn" | "letThrough" = "they are"): readonly Track[] {
    const { way, aside: steps } = this.route;
    const stop = as === "letThrough" ? way.long : this.stop;
    const stops = this.yields && as === "they are";
    const alongs: number[] = [];
    let now = this.progress;
    while (stop - now.along >= THERE && alongs.length < looks && !(stops && now.speed === 0)) {
      alongs.push(now.along);
      now = stops ? this.slowed(now, 1 / LOOKS) : this.wentOn(now, 1 / LOOKS, stop);
    }
    const isEnd = now.along >= way.long - THERE;
    const last = Math.ceil(LOOKS * (isEnd ? (["aside", "lower", "sink", "rise"] as const).reduce((sum, doing) => sum + this.lastsOf(doing), HANDS_COME_DOWN) : 0)) + 1;
    alongs.push(...Array.from({ length: last }, () => now.along));
    return BETWEEN_THEM.map((share) => alongs.map((along) => aside(way.at(way.behind(along, share * APART)), along === now.along && isEnd ? steps : 0)));
  }

  pass(seconds: number): void {
    if (this.doing === "walk") {
      this.goOn(seconds);
      return;
    }
    this.since += seconds;
    const lasts = this.lastsOf(this.doing);
    if (this.since >= lasts) this.begin(this.next, this.since - lasts);
  }

  /** How one of the two is held, or whoever they carry; null for anybody else. */
  stanceOf(id: string): Stance | null {
    if (id === this.carried.id) return this.lying();
    const bearer = (["front", "rear"] as const).find((each) => this.bearers[each] === id);
    return bearer ? this.bearing(bearer) : null;
  }

  get litter(): Litter {
    const goesDown = this.doing === "sink" ? this.since / TAKES.sinking : this.isDown && this.route.buries ? 1 : 0;
    return { ...this.bearers, carries: this.isDown && !this.route.buries ? null : this.carried.id, held: this.held, at: this.middle, sunk: eased(goesDown) * GRAVE_DEEP, roped: this.roped };
  }

  private get roped(): number {
    if (this.doing === "sink") return 1;
    return this.doing === "rise" && this.route.buries ? 1 - within(this.since / ROPES_FALL) ** 2 : 0;
  }

  private get held(): number {
    if (this.doing === "walk" || this.doing === "aside") return 1;
    return this.doing === "lower" || this.doing === "lift" ? 1 - eased((this.bent - LETS_GO) / (1 - LETS_GO)) : 0;
  }

  /** How far down the two are bent to the stretcher, from 0, upright, to 1. */
  private get bent(): number {
    const share = this.since / this.lastsOf(this.doing);
    if (this.doing === "bend" || this.doing === "lower") return share;
    return this.doing === "lift" || this.doing === "rise" ? 1 - share : 1;
  }

  /** Goes on along the way, only as fast as they can still stop in time, or slow down for a bend. */
  private goOn(seconds: number): void {
    if (!this.stopsAt(this.progress.along)) {
      this.progress = this.yields ? this.slowed(this.progress, seconds) : this.wentOn(this.progress, seconds, this.stop);
      return;
    }
    this.progress = { along: this.stop, speed: 0 };
    if (this.along >= this.route.way.long - THERE) this.begin(this.route.aside === 0 ? "lower" : "aside", 0);
  }

  /** How far along the way they go before they stop. */
  private get stop(): number {
    return Math.min(this.waitsAt ?? Infinity, this.route.way.long);
  }

  private stopsAt(along: number): boolean {
    return this.stop - along < THERE;
  }

  private slowed({ along, speed }: Progress, seconds: number): Progress {
    const slower = Math.max(0, speed - PACE.stops * seconds);
    return { along: along + Math.min(this.stop - along, slower * seconds), speed: slower };
  }

  private wentOn({ along, speed }: Progress, seconds: number, stop: number): Progress {
    const left = stop - along;
    const pace = PACE.rounds * Math.min(this.steps.front.stride, this.steps.rear.stride);
    const faster = Math.min(pace, speed + PACE.builds * seconds, Math.sqrt(2 * PACE.builds * left), this.bends[Math.floor(along / BENDS.every)] ?? pace);
    return { along: along + Math.min(left, faster * seconds), speed: faster };
  }

  private begin(doing: Doing, since: number): void {
    this.doing = doing;
    this.since = since;
  }

  private get next(): Doing {
    if (this.doing === "bend") return "lift";
    if (this.doing === "lift") return "walk";
    if (this.doing === "aside") return "lower";
    if (this.doing === "lower" && this.route.buries) return "sink";
    return this.doing === "lower" || this.doing === "sink" ? "rise" : "stand";
  }

  private lastsOf(doing: Doing): number {
    return { bend: TAKES.bending, lift: TAKES.lifting, walk: Infinity, aside: (Math.abs(this.route.aside) / ASIDE.step) * ASIDE.lasts, lower: TAKES.lowering, sink: TAKES.sinking, rise: TAKES.rising, stand: Infinity }[doing];
  }

  /** How far they have stepped aside, in metres. */
  private get stepped(): number {
    if (!this.isThere) return 0;
    return this.route.aside * (this.doing === "aside" ? eased(this.since / this.lastsOf("aside")) : 1);
  }

  private bearing(bearer: Bearer): Stance {
    return standing(this.placeOf(bearer), this.poseOf(bearer));
  }

  private placeOf(bearer: Bearer, along = this.along): Standing {
    const at = this.route.way.at(this.alongOf(bearer, along));
    return this.stepped === 0 ? at : { ...aside(at, this.stepped), turn: at.turn };
  }

  private alongOf(bearer: Bearer, along = this.along): number {
    return bearer === "front" ? along : this.route.way.behind(along, APART);
  }

  private poseOf(bearer: Bearer): Pose {
    const { standing: stands, walking, aside: stepping, lowering } = movesOf(bearer);
    const { doing } = this;
    if (doing === "walk" && this.progress.speed > 0) return heldAt(walking, this.roundOf(bearer));
    if (doing === "aside") return heldAt(stepping, this.stepped / ASIDE.step);
    if (doing === "stand") return { ...POSES.stand, holds: false };
    return doing === "walk" ? { clip: stands, holds: false, raised: 0 } : { clip: lowering, holds: false, raised: 0, at: this.bent };
  }

  /** How far through their steps a bearer is: as far as they have come, so that no foot slides, and with both feet under them wherever they stop, for which each step is a little longer or shorter. */
  private roundOf(bearer: Bearer): number {
    const { from, waitsAt, way } = this.route;
    const { stride, settles } = this.steps[bearer];
    const stops = [from, ...(waitsAt === null ? [] : [waitsAt]), way.long].map((stop) => this.alongOf(bearer, stop));
    const along = this.alongOf(bearer);
    return stops.slice(1).reduce((round, stop, index) => {
      const start = stops[index] as number;
      const steps = Math.max(1, Math.round((stop - start) / (stride / 2)));
      return round + (steps / 2) * shareOf(along, start, stop);
    }, settles);
  }

  private get middle(): Standing {
    return middleOf({ front: this.placeOf("front"), rear: this.placeOf("rear") });
  }

  private lying(): Stance {
    return lyingOn(this.middle, this.carried, this.held, this.isDown);
  }
}

/** Somebody on a stretcher that stands on the ground until these two take it up, each of them at its end. */
export function waitingOn(carried: Carried, bearers: Bearers<string>, places: Bearers<Standing>): { readonly lies: Stance; readonly litter: Litter } {
  const at = middleOf(places);
  return { lies: lyingOn(at, carried, 0, false), litter: { ...bearers, carries: carried.id, held: 0, at, sunk: 0, roped: 0 } };
}

/** The middle of a stretcher between two who stand here, on the ground; it faces the way they go. */
function middleOf({ front, rear }: Bearers<Standing>): Standing {
  const share = FROM_ITS_MIDDLE.front / APART;
  return { x: front.x + (rear.x - front.x) * share, z: front.z + (rear.z - front.z) * share, turn: turnToward(rear, front) };
}

/** How somebody lies on a stretcher, head first, so their feet point back. Whoever is wounded clings to it until it `isDown` where their bed is. */
function lyingOn({ x, z, turn }: Standing, { isDead }: Carried, held: number, isDown: boolean): Stance {
  const feet = wayOf(turn + 180);
  const raised = LIES.high + (CARRIED_HIGH - LIES.high) * held;
  const pose = isDead ? { ...LIMP, raised } : { ...POSES.lie, clip: isDown ? POSES.lie.clip : CLINGS, raised };
  return standing({ x: x + feet.x * LIES.aside, z: z + feet.z * LIES.aside, turn: turn + 180 }, pose);
}

/** How fast a stretcher may go at every so many metres of a way, in metres a second: slower the sharper it turns there, and before that no faster than they can slow down for it. */
function speedsAlong(way: RoundedWay): readonly number[] {
  const turnAt = (along: number) => turnToward(way.at(way.behind(along, APART)), way.at(along));
  const turns = Array.from({ length: Math.ceil(way.long / BENDS.every) + 1 }, (_, index) => turnAt(index * BENDS.every));
  const speeds = turns.slice(1).map((turn, index) => (BENDS.turns * BENDS.every) / Math.abs(((turn - (turns[index] as number) + 540) % 360) - 180));
  for (let index = speeds.length - 2; index >= 0; index -= 1) speeds[index] = Math.min(speeds[index] as number, Math.sqrt((speeds[index + 1] as number) ** 2 + 2 * PACE.builds * BENDS.every));
  return speeds;
}

/** A move that goes round and round, held this many rounds into it. */
const heldAt = (clip: string, rounds: number): Pose => ({ clip, holds: false, raised: 0, at: ((rounds % 1) + 1) % 1 });

/** A place so far to the left of somebody, or to their right for less than 0. */
function aside(at: Standing, by: number): GroundPoint {
  const left = wayOf(at.turn + 90);
  return { x: at.x + left.x * by, z: at.z + left.z * by };
}
