import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { inBothHands } from "../../../domain/battle/plunder";
import type { Point } from "../../../domain/battle/point";
import type { Prize } from "../../../domain/battle/prize";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { prizeToGetAwayWith } from "./goalSign";
import type { TacticalStep } from "./turns";

/**
 * Whoever has the prize wins the battle for their side once they are where they came in, whatever goes on elsewhere, but that
 * they wait there for those who are bringing something out behind them; with nobody left to keep it from them, that ends
 * nothing. Pure, as commands are: time does this, not a side.
 */
export function gettingAway(state: TacticalState, { space }: Pick<TacticalKnowledge, "space">): TacticalStep | null {
  const { prize } = state.battle;
  const events = prize && prizeToGetAwayWith(state, prize.sideId) ? carriedOut(state, prize, space) : [];
  return events.length > 0 ? { state: applyTacticalEvents(state, events), events } : null;
}

function carriedOut({ battle }: TacticalState, { carrierId, sideId, wayOut }: Prize, space: TacticalKnowledge["space"]): readonly TacticalFact[] {
  const carrier = findBattleFighter(battle, carrierId ?? "");
  const isOut = (at: Point) => wayOut.some((cell) => space.sameCell(cell, at));
  if (!carrier || carrier.blow || carrier.route.length > 0 || !isOut(carrier.at)) return [];
  const isBringingMore = (fighter: BattleFighter) => fighter.sideId === sideId && isStanding(fighter) && inBothHands(battle, fighter) !== null && fighter.route.length > 0 && isOut(fighter.route.at(-1) as Point);
  if (battle.fighters.some(isBringingMore)) return [];
  return [{ type: "prizeCarriedOut", fighterId: carrier.id }, { type: "battleWon", sideId }];
}
