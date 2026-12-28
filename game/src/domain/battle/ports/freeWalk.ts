import type { BattleFighter, BattleFighterId, BattleState } from "../battleState";
import type { Point } from "../point";
import type { Way } from "../tacticalEvents";
import type { Whereabouts } from "./gridSpace";

/**
 * How fighters go about a battlefield while nobody fights: in real time, everybody at once, straight to where they are
 * bound rather than from cell to cell, and nobody through anybody or anything. Where they stop, each stands on a cell
 * of their own.
 */
export interface FreeWalk {
  /** The ways these go to a spot together, each to a cell of their own at it or as near to it as there is room. Nobody is among them for whom there is no way. */
  waysTo(battle: BattleState, fighterIds: readonly BattleFighterId[], to: Point): readonly Way[];
  /** The cell at a spot that whoever of these is sent there would take first: its own, or the nearest to it with room; null where there is none. */
  cellAt(battle: BattleState, fighterIds: readonly BattleFighterId[], to: Point): Point | null;
  /** The way each of these goes to the nearest cell that suits them, each to another; those for whom there is none stay. `lie`: where all of those cells are, if that is known. */
  waysWhere(battle: BattleState, fighterIds: readonly BattleFighterId[], suits: (fighter: BattleFighter, cell: Point) => boolean, lie?: Whereabouts): readonly Way[];
  /** Lets this much time pass, in seconds: those on their way walk on, these of them at a stroll. */
  advance(battle: BattleState, seconds: number, strolling?: readonly BattleFighterId[]): BattleState;
  /** The cell each of these takes as a fight begins, wherever they were: the nearest that is free, never through a wall, nor next to an enemy they weren't beside already. */
  cellsFor(battle: BattleState, fighterIds: readonly BattleFighterId[]): ReadonlyMap<BattleFighterId, Point>;
}
