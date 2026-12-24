import type { Stats } from "../model/stats";
import type { Blow } from "./blow";
import type { Board } from "./board";
import type { Point } from "./point";

export type SideId = string;
export type BattleFighterId = string;

/** One side of a battle, fielding fighters of one warband type. */
export interface BattleSide {
  readonly id: SideId;
  readonly name: string;
  readonly warbandTypeId: string;
}

/** What a fighter was told to do. It keeps doing it until told otherwise or it can't. */
export type Order =
  | { readonly type: "hold" }
  | { readonly type: "moveTo"; readonly to: Point }
  | { readonly type: "attack"; readonly targetId: BattleFighterId };

/** What a fighter is doing this moment. The view picks its animation from it. */
export type Activity = "idle" | "moving" | "striking" | "down";

export interface BattleFighter {
  readonly id: BattleFighterId;
  readonly sideId: SideId;
  readonly name: string;
  readonly recruitId: string;
  readonly stats: Stats;
  readonly at: Point;
  /** The direction it faces, not necessarily of length one: while it strikes, the way to its target and how far that is. */
  readonly facing: Point;
  /** The wounds it started the battle with, and those it has left. */
  readonly wounds: number;
  readonly woundsLeft: number;
  readonly order: Order;
  /** The spots it still walks through to carry out its order, nearest first. */
  readonly route: readonly Point[];
  readonly activity: Activity;
  /** The blow it is striking, from its swing until it has followed through; null while it does anything else. */
  readonly blow: Blow | null;
  /** Seconds before it can strike again, where only time keeps it from doing so. */
  readonly recovery: number;
}

export interface BattleState {
  readonly board: Board;
  readonly sides: readonly BattleSide[];
  readonly fighters: readonly BattleFighter[];
  /** Seconds of battle played so far. */
  readonly clock: number;
  /** Next number used to make a unique fighter id. */
  readonly nextSerial: number;
  /** The side left standing once the other side's fighters are all down, or null. */
  readonly winner: SideId | null;
}

export const HOLD: Order = { type: "hold" };

export function findBattleFighter(state: BattleState, id: BattleFighterId): BattleFighter | undefined {
  return state.fighters.find((fighter) => fighter.id === id);
}

export function isStanding(fighter: BattleFighter): boolean {
  return fighter.activity !== "down";
}

/** The fighter with this many wounds less; left with none it falls, and whatever it was doing ends there. */
export function wounded(fighter: BattleFighter, wounds: number): BattleFighter {
  const woundsLeft = Math.max(0, fighter.woundsLeft - wounds);
  if (woundsLeft > 0) return { ...fighter, woundsLeft };
  return { ...fighter, woundsLeft, activity: "down", order: HOLD, route: [], blow: null };
}

export function replaceBattleFighter(state: BattleState, updated: BattleFighter): BattleState {
  return { ...state, fighters: state.fighters.map((fighter) => (fighter.id === updated.id ? updated : fighter)) };
}
