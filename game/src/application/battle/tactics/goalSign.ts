import type { BattleFighterId, SideId } from "../../../domain/battle/battleState";
import { knownFinds, lyingFinds } from "../../../domain/battle/plunder";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";
import type { Goal, GoalSign } from "../../../domain/battle/ports/goal";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { capitalised } from "../../presenters/words";
import type { BoardSign } from "../../view/battle/battlePicture";

/** Where a side is to go next, the first thing first: to what or whom it is out for, and to the middle of the way out, once anything has to be got out. None where there is nothing for them to do about any of it. */
export function goalsAhead(state: TacticalState, sideId: SideId, seen: ReadonlySet<BattleFighterId>, goals: readonly Goal[]): readonly GoalSign[] {
  if (state.phase === "over") return [];
  const signs = goals.flatMap((goal) => goal.signs?.(state, sideId, seen) ?? []);
  const middle = middleOf(wayOutFor(state, sideId, goals));
  return [...signs, ...(middle ? [{ id: "way-out", at: middle, name: "way out" }] : [])];
}

/** What is said over each of those. */
export const goalSigns = (...asked: Parameters<typeof goalsAhead>): readonly BoardSign[] => goalsAhead(...asked).map(signOf);

function signOf({ id, at, over = at, name, fighterId, left }: GoalSign): BoardSign {
  if (left !== undefined) return { id, at: over, name: capitalised(name), left, on: { type: "pointAtBarrier" } };
  return { id, at: over, name: capitalised(name), on: fighterId === undefined ? { type: "pointAtCell", at } : { type: "pointAtFighter", fighterId } };
}

/** What is said over everything else that lies there for a side to take, as far as they know of it: what it comes to, but of a thing for their camp, which is never sold, only that it is that. */
export function findSigns({ phase, battle }: TacticalState, sideId: SideId, currency = "gold"): readonly BoardSign[] {
  if (phase === "over" || battle.plunder?.sideId !== sideId) return [];
  return knownFinds(lyingFinds(battle)).map(({ id, at, name, worth, forCamp }) => ({ id, at, ...(forCamp ? { name: `${capitalised(name)} for the camp` } : { name: capitalised(name), worth: `${worth} ${currency}` }), on: { type: "pointAtFind", findId: id } }));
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
