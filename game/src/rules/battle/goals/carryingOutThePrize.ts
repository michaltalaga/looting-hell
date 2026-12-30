import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { inBothHands } from "../../../domain/battle/plunder";
import type { Point } from "../../../domain/battle/point";
import type { Goal, Reached } from "../../../domain/battle/ports/goal";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Prize } from "../../../domain/battle/prize";
import { lyingPrize, prizeToGetAwayWith } from "../../../domain/battle/prize";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { hasRivals } from "../../../domain/battle/tacticalState";

/**
 * Getting away with what the side came for: whoever has it wins the battle once they are where they came in, whatever goes on
 * elsewhere, but that they wait there for those who are bringing something out behind them. With nobody left to keep it from them, that ends nothing.
 */
export const carryingOutThePrize: Goal = {
  reached: (state, space) => {
    const { prize } = state.battle;
    return prize && prizeToGetAwayWith(state, prize.sideId) ? carriedOut(state, prize, space) : null;
  },
  isObjectiveMet: ({ battle: { prize } }, sideId) => (prize?.sideId === sideId ? prize.isHome === true : null),
  task: (state, sideId) => {
    const { prize } = state.battle;
    if (state.phase === "over" || prize?.sideId !== sideId) return null;
    if (!hasRivals(state, sideId)) return prize.carrierId === null ? `take ${prize.name} before you finish` : null;
    return prize.carrierId === null ? `take ${prize.name} and get out` : `carry ${prize.name} out where you came in`;
  },
  victory: ({ battle: { prize } }, sideId) => {
    if (prize?.sideId !== sideId) return null;
    if (prize.carriedOut) return `You got away with ${prize.name}.`;
    return prize.isHome ? `The enemy is broken. The field is yours, and ${prize.name}.` : null;
  },
  signs: ({ battle }, sideId) => {
    const lying = lyingPrize(battle);
    return lying?.sideId === sideId ? [{ id: lying.propId, at: lying.at, ...(lying.on ? { over: lying.on.at } : {}), name: lying.name }] : [];
  },
  wayOut: (state, sideId) => {
    const prize = prizeToGetAwayWith(state, sideId);
    return prize && prize.carrierId !== null ? prize.wayOut : [];
  },
};

function carriedOut({ battle }: TacticalState, { carrierId, sideId, wayOut }: Prize, space: GridSpace): Reached | null {
  const carrier = findBattleFighter(battle, carrierId ?? "");
  const isOut = (at: Point) => wayOut.some((cell) => space.sameCell(cell, at));
  if (!carrier || !isStanding(carrier) || carrier.blow || carrier.route.length > 0 || !isOut(carrier.at)) return null;
  const isBringingMore = (fighter: BattleFighter) => fighter.sideId === sideId && isStanding(fighter) && inBothHands(battle, fighter) !== null && fighter.route.length > 0 && isOut(fighter.route.at(-1) as Point);
  return battle.fighters.some(isBringingMore) ? null : { sideId, events: [{ type: "prizeCarriedOut", fighterId: carrier.id }] };
}
