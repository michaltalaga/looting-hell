import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { metresBetween } from "../../../domain/battle/point";
import type { Prize } from "../../../domain/battle/prize";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { prizeToWin } from "./goalSign";
import type { TacticalStep } from "./turns";

/** How near to the prize, in metres, whoever comes for it takes it up: from beside it, as they would else walk into it. */
const WITHIN_REACH = 0.7;

/**
 * What becomes of the prize now, if anything: whoever comes for it takes it up, and whoever has it wins the battle for their side
 * once they are where they came in, whatever goes on elsewhere; with nobody left to keep it from them, that ends nothing. Pure, as commands are: time does this, not a side.
 */
export function atPrize(state: TacticalState, { space }: Pick<TacticalKnowledge, "space">): TacticalStep | null {
  const { prize } = state.battle;
  if (!prize || state.phase === "over") return null;
  if (prize.carrierId === null) return takingUp(state, { space });
  const events = prizeToWin(state, prize.sideId) ? carriedOut(state, prize, space) : [];
  return events.length > 0 ? { state: applyTacticalEvents(state, events), events } : null;
}

/** What follows of the fall of whoever has the prize: it lies beside them, where nobody is, for the next to take up. */
export function dropping(state: TacticalState, _just: readonly TacticalFact[], { space }: Pick<TacticalKnowledge, "space">): TacticalStep | null {
  const { fighters, prize } = state.battle;
  const carrier = findBattleFighter(state.battle, prize?.carrierId ?? "");
  if (!carrier || isStanding(carrier)) return null;
  const others = fighters.filter((fighter) => fighter !== carrier);
  const [beside] = space.reachable(carrier.at, 1, { occupied: (cell) => others.some(({ at }) => space.sameCell(at, cell)), stopsAt: () => false });
  const events: readonly TacticalFact[] = [{ type: "prizeDropped", fighterId: carrier.id, at: beside?.to ?? carrier.at }];
  return { state: applyTacticalEvents(state, events), events };
}

/** Whoever comes for the prize takes it up, now that they are there: what is sure to happen once a walk to it ends. */
export function takingUp(state: TacticalState, { space }: Pick<TacticalKnowledge, "space">): TacticalStep | null {
  const { prize } = state.battle;
  const events = prize?.carrierId === null ? takenUp(state, prize, space) : [];
  return events.length > 0 ? { state: applyTacticalEvents(state, events), events } : null;
}

function takenUp({ battle }: TacticalState, prize: Prize, space: TacticalKnowledge["space"]): readonly TacticalFact[] {
  const comesForIt = ({ at, route }: BattleFighter) => space.sameCell(route.at(-1) ?? at, prize.at) && metresBetween(at, prize.at) <= WITHIN_REACH;
  const taker = battle.fighters.find((fighter) => fighter.sideId === prize.sideId && isStanding(fighter) && !fighter.blow && comesForIt(fighter));
  return taker ? [{ type: "prizeTaken", fighterId: taker.id }] : [];
}

function carriedOut({ battle }: TacticalState, { carrierId, sideId, wayOut }: Prize, space: TacticalKnowledge["space"]): readonly TacticalFact[] {
  const carrier = findBattleFighter(battle, carrierId ?? "");
  if (!carrier || carrier.blow || carrier.route.length > 0 || !wayOut.some((cell) => space.sameCell(cell, carrier.at))) return [];
  return [{ type: "prizeCarriedOut", fighterId: carrier.id }, { type: "battleWon", sideId }];
}
