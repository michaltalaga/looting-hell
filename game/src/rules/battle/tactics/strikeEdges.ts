import { isStanding } from "../../../domain/battle/battleState";
import { metresBetween } from "../../../domain/battle/point";
import type { StrikeEdge } from "../../../domain/battle/ports/tacticalRules";
import { isShot } from "../../standard/stats";

/** The edge for each other fighter of the attacker's side next to the defender. */
const FLANK_EDGE = 1;
/** Up to this many metres a shot is as good as from right beside its target; for each beyond, it loses this much. */
const NEAR_SHOT = 3;
const EDGE_LOST_PER_METRE = 0.25;

/** Friends of the attacker standing next to the defender give a blow by hand an edge: the defender can't face them all. */
export const flanking: StrikeEdge = ({ battle, attacker, defender, weapon, space }) => {
  if (isShot(weapon.stats)) return 0;
  return battle.fighters.filter((fighter) => fighter.id !== attacker.id && fighter.sideId === attacker.sideId && isStanding(fighter) && space.touches(fighter.at, defender.at)).length * FLANK_EDGE;
};

/** A shot is the harder the further off its target is. */
export const farOff: StrikeEdge = ({ attacker, defender, weapon }) => (isShot(weapon.stats) ? -EDGE_LOST_PER_METRE * Math.max(0, metresBetween(attacker.at, defender.at) - NEAR_SHOT) : 0);
