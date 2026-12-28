import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, lastSideStanding } from "../../../domain/battle/battleState";
import type { Find } from "../../../domain/battle/plunder";
import type { Point } from "../../../domain/battle/point";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { TacticalStep } from "./turns";

/**
 * What follows of the end of a battle: what those of the side who still stand have on them comes home with them. With the
 * field to themselves that is all of it; else they have to run, and what somebody carries in both hands comes out only with
 * who has reached the way out, while what is in their pockets does with everybody. One rule for every way a battle ends.
 */
export function gettingHome(state: TacticalState, just: readonly TacticalFact[], context: Pick<TacticalKnowledge, "space">): TacticalStep | null {
  const { prize, plunder } = state.battle;
  if (state.phase !== "over" || (!prize && !plunder) || !just.some(({ type }) => type === "battleWon" || type === "retreated")) return null;
  const finds = (plunder?.finds ?? []).filter((find) => comesHome(state, find, context));
  const events: readonly TacticalFact[] = [{ type: "broughtHome", findIds: finds.map(({ id }) => id), withPrize: isPrizeHome(state) }];
  return { state: applyTacticalEvents(state, events), events };
}

function comesHome(state: TacticalState, { bulk, carrierId }: Find, { space }: Pick<TacticalKnowledge, "space">): boolean {
  const { battle: { plunder } } = state;
  const carrier = standing(state, carrierId);
  const isOut = (at: Point) => plunder?.wayOut.some((cell) => space.sameCell(cell, at)) ?? false;
  return carrier !== null && (bulk === "pocket" || hasTheField(state, carrier.sideId) || isOut(carrier.at));
}

function isPrizeHome(state: TacticalState): boolean {
  const { prize } = state.battle;
  const carrier = standing(state, prize?.carrierId ?? null);
  return carrier !== null && (prize?.carriedOut === true || hasTheField(state, carrier.sideId));
}

/** Whether a side has won with nobody left to keep anything from it: all of the enemy have fallen, or left. */
function hasTheField({ battle, retreated }: TacticalState, sideId: SideId): boolean {
  return battle.winner === sideId && (lastSideStanding(battle) === sideId || (retreated !== null && retreated !== sideId));
}

function standing({ battle }: TacticalState, id: string | null): BattleFighter | null {
  const fighter = findBattleFighter(battle, id ?? "");
  return fighter && isStanding(fighter) ? fighter : null;
}
