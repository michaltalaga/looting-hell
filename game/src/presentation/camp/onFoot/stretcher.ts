import type { GroundPoint, Standing } from "../road/ground";
import { turnToward, wayOf } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Goes } from "./carrying/deed";
import type { Stance } from "./performer";
import type { RoundedWay } from "./roundedWay";
import type { Tipped } from "./settingDown/tipped";
import { standing } from "./walking";

// What a stretcher is: who carries it, how far apart they are, and how somebody lies on it.

/** The two who carry a stretcher: one goes before it, one after. */
export interface Bearers<T> {
  readonly front: T;
  readonly rear: T;
}
export type Bearer = keyof Bearers<unknown>;

/** The same said of each of the two. */
export const byBearer = <T>(of: (bearer: Bearer) => T): Bearers<T> => ({ front: of("front"), rear: of("rear") });

/** How a bearer walks: how far a round of their steps gets them, in metres, and how far through it, from 0 to 1, their feet are nearest to where they are as they stand. */
export interface Stride {
  readonly stride: number;
  readonly settles: number;
}

/** All of a bearer's steps: with the stretcher, and how they go anywhere without it. */
export interface Steps extends Stride {
  readonly goes: Goes;
}

/** Somebody who is carried: the dead lie limp. */
export interface Carried {
  readonly id: string;
  readonly isDead: boolean;
}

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
  /** How it is tipped, with whoever lay on it, where it is. */
  readonly tips?: Tipped;
}

/** How far before the stretcher's middle the one goes, and how far behind it the other, in metres. The moves and the stretcher's model are made for that. */
export const FROM_ITS_MIDDLE: Bearers<number> = { front: 1.25, rear: 1.33 };
/** How far the bearers are apart. */
export const APART = FROM_ITS_MIDDLE.front + FROM_ITS_MIDDLE.rear;
/** Whoever is carried lies this far from the stretcher's middle toward their own feet, and this high over the ground it stands on, in metres. */
export const LIES = { aside: 0.12, high: 0.29 } as const;
/** How high they lie while they are carried, in metres. */
const CARRIED_HIGH = 0.8;
/** How the dead lie, and what the wounded do on their way. */
const LIMP: Pose = { clip: "go-limp", at: 1, holds: false, raised: 0 };
export const CLINGS = "cling";

/** The moves of whoever is carried. */
export const liesIn = (isDead: boolean): readonly string[] => (isDead ? [LIMP.clip] : [CLINGS, POSES.lie.clip]);

/** Somebody on a stretcher that stands on the ground until these two take it up, each of them at its end. */
export function waitingOn(carried: Carried, bearers: Bearers<string>, places: Bearers<Standing>): { readonly lies: Stance; readonly litter: Litter } {
  const at = middleOf(places);
  return { lies: lyingOn(at, carried, 0, false), litter: { ...bearers, carries: carried.id, held: 0, at, sunk: 0, roped: 0 } };
}

/** Where the middle of a stretcher is once the one in front is so far along a way. */
export const middleAt = (way: RoundedWay, along: number): Standing => middleOf({ front: way.at(along), rear: way.at(way.behind(along, APART)) });

/** The middle of a stretcher between two who stand here, on the ground; it faces the way they go. */
export function middleOf({ front, rear }: Bearers<Standing>): Standing {
  const share = FROM_ITS_MIDDLE.front / APART;
  return { x: front.x + (rear.x - front.x) * share, z: front.z + (rear.z - front.z) * share, turn: turnToward(rear, front) };
}

/** How somebody lies on a stretcher, head first, so their feet point back. Whoever is wounded clings to it until it `isDown` where their bed is. */
export function lyingOn(at: Standing, carried: Carried, held: number, isDown: boolean): Stance {
  return lyingAt(at, carried, LIES.high + (CARRIED_HIGH - LIES.high) * held, isDown);
}

/** How somebody lies on the ground who fell off a stretcher, whose middle would be here. */
export const fallenOff = (at: Standing, carried: Carried): Stance => lyingAt(at, carried, 0, true);

function lyingAt({ x, z, turn }: Standing, { isDead }: Carried, raised: number, isDown: boolean): Stance {
  const feet = wayOf(turn + 180);
  const pose = isDead ? { ...LIMP, raised } : { ...POSES.lie, clip: isDown ? POSES.lie.clip : CLINGS, raised };
  return standing({ x: x + feet.x * LIES.aside, z: z + feet.z * LIES.aside, turn: turn + 180 }, pose);
}

/** A place so far to the left of somebody, or to their right for less than 0. */
export function aside(at: Standing, by: number): GroundPoint {
  const left = wayOf(at.turn + 90);
  return { x: at.x + left.x * by, z: at.z + left.z * by };
}
