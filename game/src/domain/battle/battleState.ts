import type { Stats } from "../model/stats";
import type { Ailment } from "./ailments";
import type { Barrier } from "./barrier";
import type { Blow } from "./blow";
import type { Board, DoorId } from "./board";
import type { Gait } from "./pace";
import type { Plunder } from "./plunder";
import type { Point } from "./point";
import type { Prize } from "./prize";
import type { Quarry } from "./quarry";
import type { Trait } from "./trait";

export type SideId = string;
export type BattleFighterId = string;

/** One side of a battle, fielding fighters of one warband type. */
export interface BattleSide {
  readonly id: SideId;
  readonly name: string;
  readonly warbandTypeId: string;
}

/** What a fighter is doing this moment; reeling, they are thrown back by a blow. The view picks its animation from it. */
export type Activity = "idle" | Gait | "striking" | "reeling" | "down";

export interface BattleFighter {
  readonly id: BattleFighterId;
  readonly sideId: SideId;
  readonly name: string;
  readonly recruitId: string;
  /** The injuries it came with for good, by id, which show on it; none: it is whole. */
  readonly lastingInjuries?: readonly string[];
  readonly stats: Stats;
  /** What the armour it wears does, all of it added up; none: it wears none. */
  readonly armour?: Stats;
  /** What they have of their own, whatever the kind of fighter they are; none: nothing. */
  readonly traits?: readonly Trait[];
  /** What blows have left them with for a while; none: nothing. */
  readonly ails?: readonly Ailment[];
  /** Those of their weapons that have to be loaded again before they shoot, by id; none: all are loaded. */
  readonly unloaded?: readonly string[];
  readonly at: Point;
  /** The direction it faces, not necessarily of length one: while it strikes, the way to its target and how far that is. */
  readonly facing: Point;
  /** The wounds it started the battle with, and those it has left. */
  readonly wounds: number;
  readonly woundsLeft: number;
  /** The spots it still walks through, nearest first. */
  readonly route: readonly Point[];
  readonly activity: Activity;
  /** The blow it is striking, from its swing until it has followed through; null while it does anything else. */
  readonly blow: Blow | null;
}

export interface BattleState {
  readonly board: Board;
  readonly sides: readonly BattleSide[];
  readonly fighters: readonly BattleFighter[];
  /** The doors of its houses that stand open; none: all are closed. */
  readonly openDoors?: readonly DoorId[];
  /** Who has gone down, in the order they fell; none: nobody has since the battle opened. */
  readonly fallen?: readonly BattleFighterId[];
  /** What one side has come for; none: only to beat the other. */
  readonly prize?: Prize;
  /** What else there is to be taken there; none: nothing. */
  readonly plunder?: Plunder;
  /** Whom one side has come to kill, if anybody. */
  readonly quarry?: Quarry;
  /** What one side has come to break down, if anything. */
  readonly barrier?: Barrier;
  /** Seconds of battle played so far. */
  readonly clock: number;
  /** The side left standing once the other side's fighters are all down, or null. */
  readonly winner: SideId | null;
}

export function findBattleFighter(state: BattleState, id: BattleFighterId): BattleFighter | undefined {
  return state.fighters.find((fighter) => fighter.id === id);
}

export function isStanding(fighter: BattleFighter): boolean {
  return fighter.activity !== "down";
}

/** The one side with fighters still standing, once every other has none: the field is theirs. Null while two or more stand. */
export function lastSideStanding({ sides, fighters }: Pick<BattleState, "sides" | "fighters">): SideId | null {
  const [last, ...others] = sides.filter((side) => fighters.some((fighter) => fighter.sideId === side.id && isStanding(fighter)));
  return last && others.length === 0 ? last.id : null;
}

/** Those who lie on the board, in the order they fell; those who lay there from the start come first. */
export function lyingIn({ fighters, fallen = [] }: Pick<BattleState, "fighters" | "fallen">): readonly BattleFighter[] {
  return fighters.filter((fighter) => !isStanding(fighter)).toSorted((one, other) => fallen.indexOf(one.id) - fallen.indexOf(other.id));
}

/** Which way somebody at one point faces another, and how far that is. */
export function facingTo(from: Point, to: Point): Point {
  return { x: to.x - from.x, z: to.z - from.z };
}

/** Nearer to each other than this, in metres, two spots are one, and what lies between them is only what rounding left. */
const SAME_SPOT = 1e-6;

/** Which way a fighter faces who goes straight to this spot: as before where they are there already. */
export function facingOnTheWay({ at, facing }: Pick<BattleFighter, "at" | "facing">, to: Point): Point {
  const way = facingTo(at, to);
  return Math.hypot(way.x, way.z) > SAME_SPOT ? way : facing;
}

/** Which way fighters face as they are set down: the middle of the board. */
export function facingMiddle(board: Board, at: Point): Point {
  return facingTo(at, { x: board.width / 2, z: board.depth / 2 });
}

/** The fighter with this many wounds less; left with none it falls, and whatever it was doing ends there. */
export function wounded(fighter: BattleFighter, wounds: number): BattleFighter {
  const woundsLeft = Math.max(0, fighter.woundsLeft - wounds);
  if (woundsLeft > 0) return { ...fighter, woundsLeft };
  return { ...fighter, woundsLeft, activity: "down", route: [], blow: null };
}

/** The battle with this fighter as it is now; one who has just gone down is the last to have fallen. */
export function replaceBattleFighter(state: BattleState, updated: BattleFighter): BattleState {
  const before = findBattleFighter(state, updated.id);
  const falls = before !== undefined && isStanding(before) && !isStanding(updated);
  const fighters = state.fighters.map((fighter) => (fighter === before ? updated : fighter));
  return falls ? { ...state, fighters, fallen: [...(state.fallen ?? []), updated.id] } : { ...state, fighters };
}
