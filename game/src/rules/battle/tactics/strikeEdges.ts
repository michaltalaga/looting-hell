import { isStanding } from "../../../domain/battle/battleState";
import type { StrikeEdge } from "../../../domain/battle/ports/tacticalRules";

/** The edge for each other fighter of the attacker's side next to the defender, and the most it adds up to. */
const FLANK_EDGE = 1;
const MOST_FLANKERS = 2;
/** The edge for having walked before striking in the same activation. */
const CHARGE_EDGE = 1;

/** Friends of the attacker standing next to the defender give it an edge: the defender can't face them all. */
export const flanking: StrikeEdge = ({ battle, attacker, defender, space }) => {
  const flankers = battle.fighters.filter((fighter) => fighter.id !== attacker.id && fighter.sideId === attacker.sideId && isStanding(fighter) && space.distance(fighter.at, defender.at) <= 1);
  return Math.min(flankers.length, MOST_FLANKERS) * FLANK_EDGE;
};

/** A fighter that walked in before striking hits with its weight behind the blow. */
export const charging: StrikeEdge = ({ walked }) => (walked > 0 ? CHARGE_EDGE : 0);
