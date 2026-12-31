import type { BattleFighter, BattleState } from "../../../domain/battle/battleState";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { Activation } from "../../../domain/battle/tacticalState";
import { turnLeft } from "../../../domain/battle/turnLeft";
import type { Weapon } from "../../../domain/battle/weapon";
import { plural } from "../../presenters/words";
import type { TurnShown } from "../../view/battle/battlePicture";
import type { Attack } from "../../view/battle/boardHighlights";

/** So many action points as a player is told them, such as "3 points". */
export const pointsTold = (points: number): string => plural(points, "point", "points");

/** The action points a fighter has left of their turn. */
export function turnOf(battle: BattleState, fighter: BattleFighter, activation: Activation, knowledge: Pick<TacticalKnowledge, "tactics" | "allowance">): TurnShown {
  return { fighterId: fighter.id, left: turnLeft(battle, fighter, activation, knowledge).effort.points, whole: knowledge.tactics.means(fighter, battle).points };
}

/** The same in words, such as "4 of 6 action points". */
export const turnTold = ({ left, whole }: TurnShown): string => `${left} of ${whole} action points`;

/** How somebody attacks who has these weapons. */
export const attackWith = (arms: readonly Weapon[]): Attack => (arms.some(({ shoots }) => shoots) ? "shoot" : "strike");

/** Whether somebody could still attack after a way, or load what they have shot with, as it is said beside what the way costs. */
export const leavesTold = (does: Attack | "load", isEnough: boolean): string => (isEnough ? `can still ${does}` : `can't ${does} after that`);

/** Why an enemy can't be attacked now, as it is said over their head. */
export function whyNotTold(refusal: TacticalRefusal): string {
  if (refusal.code === "tooFewPoints") return `Needs ${pointsTold(refusal.needs)}`;
  if (refusal.code === "stunnedLately") return "Not twice in a row";
  return refusal.code === "handsFull" ? "Hands full" : "Out of reach";
}
