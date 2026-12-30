import type { BattleFighter, BattleState } from "../../../domain/battle/battleState";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { Activation } from "../../../domain/battle/tacticalState";
import { turnLeft } from "../../../domain/battle/turnLeft";
import { plural } from "../../presenters/words";

/** So many action points as a player is told them, such as "3 points". */
export const pointsTold = (points: number): string => plural(points, "point", "points");

/** What a fighter has left of their turn, such as "4 of 6 action points". */
export function turnTold(battle: BattleState, fighter: BattleFighter, activation: Activation, knowledge: Pick<TacticalKnowledge, "tactics" | "allowance">): string {
  return `${turnLeft(battle, fighter, activation, knowledge).effort.points} of ${knowledge.tactics.means(fighter, battle).points} action points`;
}
