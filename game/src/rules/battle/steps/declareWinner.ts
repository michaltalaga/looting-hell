import { isStanding } from "../../../domain/battle/battleState";
import type { FlowStep } from "../../../domain/battle/ports/battleFlow";

/** Once at least two sides have fielded fighters and only one side still has any standing, that side has won. */
export const declareWinner: FlowStep = (state) => {
  const fielded = state.sides.filter((side) => state.fighters.some((fighter) => fighter.sideId === side.id));
  const standing = fielded.filter((side) => state.fighters.some((fighter) => fighter.sideId === side.id && isStanding(fighter)));
  const winner = fielded.length >= 2 && standing.length === 1 ? (standing[0]?.id ?? null) : null;
  if (winner === state.winner) return { state, events: [] };
  return { state: { ...state, winner }, events: winner ? [{ type: "battleWon", sideId: winner }] : [] };
};
