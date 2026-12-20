import type { BattleFighter, BattleState } from "./battleState";
import { isStanding } from "./battleState";
import type { Walk } from "./ports/gridSpace";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import type { Point } from "./point";
import { weaponsReaching } from "./strikes";
import type { TacticalState } from "./tacticalState";

/** Where a fighter can walk with these steps: other standing fighters' cells are taken, and coming next to a standing enemy ends a walk (its zone of control). */
export function walksOf(battle: BattleState, fighter: BattleFighter, steps: number, { space }: Pick<TacticalKnowledge, "space">): readonly Walk[] {
  const others = battle.fighters.filter((other) => other.id !== fighter.id && isStanding(other));
  const enemies = others.filter((other) => other.sideId !== fighter.sideId);
  return space.reachable(fighter.at, steps, {
    occupied: (cell: Point) => others.some((other) => space.sameCell(other.at, cell)),
    stopsAt: (cell: Point) => enemies.some((enemy) => space.distance(enemy.at, cell) <= 1),
  });
}

/** The standing enemies one of the fighter's weapons reaches from where it stands. */
export function enemiesWithinReach(state: TacticalState, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): readonly BattleFighter[] {
  return state.battle.fighters.filter((other) => other.sideId !== fighter.sideId && isStanding(other) && weaponsReaching(state, fighter, other, knowledge).length > 0);
}
