import type { BattleFighterId, SideId } from "../../../domain/battle/battleState";
import { knownFinds, lyingFinds } from "../../../domain/battle/plunder";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";
import type { Goal, GoalSign } from "../../../domain/battle/ports/goal";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { capitalised } from "../../presenters/words";
import type { BoardIntent } from "../../view/battle/tacticalIntent";

/** A word over a spot of the board where something is for the player's side: what or whom they have come for, the way out with it, or anything else worth taking. */
export interface BoardSign {
  readonly id: string;
  readonly at: Point;
  readonly name: string;
  /** What a click on it is a click on. */
  readonly on: BoardIntent;
  /** What it comes to in the funds, for a thing to be sold, such as "120 gold". */
  readonly worth?: string;
}

/** What is said over where a side is to go next, the first thing first: over what or whom it is out for, and over the middle of the way out, once anything has to be got out. None where there is nothing for them to do about any of it. */
export function goalSigns(state: TacticalState, sideId: SideId, seen: ReadonlySet<BattleFighterId>, goals: readonly Goal[]): readonly BoardSign[] {
  if (state.phase === "over") return [];
  const signs = goals.flatMap((goal) => goal.signs?.(state, sideId, seen) ?? []);
  const middle = middleOf(wayOutFor(state, sideId, goals));
  return [...signs.map(signOf), ...(middle ? [{ id: "way-out", at: middle, name: "Way out", on: { type: "pointAtCell", at: middle } } as const] : [])];
}

function signOf({ id, at, name, fighterId }: GoalSign): BoardSign {
  return { id, at, name: capitalised(name), on: fighterId === undefined ? { type: "pointAtCell", at } : { type: "pointAtFighter", fighterId } };
}

/** What is said over everything else that lies there for a side to take, as far as they know of it. */
export function findSigns({ phase, battle }: TacticalState, sideId: SideId, currency = "gold"): readonly BoardSign[] {
  if (phase === "over" || battle.plunder?.sideId !== sideId) return [];
  return knownFinds(lyingFinds(battle)).map(({ id, at, name, worth }) => ({ id, at, name: capitalised(name), worth: `${worth} ${currency}`, on: { type: "pointAtFind", findId: id } }));
}

/** The cells over which a side gets out with what it is out for; none while it has nothing to get out, or nobody is left who would keep them from it. */
export function wayOutFor(state: TacticalState, sideId: SideId, goals: readonly Goal[]): readonly Point[] {
  return goals.map(({ wayOut }) => wayOut?.(state, sideId) ?? []).find((cells) => cells.length > 0) ?? [];
}

/** Whichever of these cells is nearest to the middle of them all. */
function middleOf(cells: readonly Point[]): Point | null {
  const mean = (along: "x" | "z") => cells.reduce((sum, cell) => sum + cell[along], 0) / cells.length;
  const middle = { x: mean("x"), z: mean("z") };
  return cells.toSorted((one, other) => metresBetween(one, middle) - metresBetween(other, middle))[0] ?? null;
}
