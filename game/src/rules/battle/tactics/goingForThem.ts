import type { Aim, Approach } from "../../../domain/battle/approach";
import { approach } from "../../../domain/battle/approach";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { hasPrize } from "../../../domain/battle/prize";
import type { Point } from "../../../domain/battle/point";
import { atHeight, heightOf } from "../../../domain/battle/point";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { armsOf } from "../../../domain/battle/strikes";
import type { TacticalState } from "../../../domain/battle/tacticalState";

/** How a fighter gets on, with these steps, toward where they can strike at any of these, at whoever has the prize before all others; null where they can already, or get no nearer now. */
export function goingForThem(state: TacticalState, fighter: BattleFighter, steps: number, enemies: readonly BattleFighter[], knowledge: TacticalKnowledge): Approach | null {
  const thief = thiefIn(enemies, state);
  const toThief = thief ? approach(state.battle, fighter, steps, toStrike(state, fighter, [thief], knowledge), knowledge) : null;
  return toThief ?? approach(state.battle, fighter, steps, toStrike(state, fighter, enemies, knowledge), knowledge);
}

/** So many steps more than there are at the most from the middle of these people to where one of them can be struck, as distances are told between floors, and from the edge of a body. */
const TO_SPARE = 2;

/** Going to where a fighter has any of these within reach. */
export function toStrike(state: TacticalState, fighter: BattleFighter, enemies: readonly BattleFighter[], knowledge: Pick<TacticalKnowledge, "space" | "tactics">): Aim {
  const { space, tactics } = knowledge;
  const arms = armsOf(state, fighter, knowledge);
  const furthest = Math.max(...arms.map((weapon) => tactics.range(weapon)));
  const middle = middleOf(enemies.map(({ at }) => at));
  const suits = (cell: Point) => enemies.some((enemy) => space.distance(cell, enemy.at) <= furthest && tactics.reaching(arms, { battle: state.battle, attacker: { ...fighter, at: cell }, defender: enemy, space }).length > 0);
  return { suits, lie: { at: middle, steps: Math.max(0, ...enemies.map(({ at }) => space.distance(middle, at))) + furthest + TO_SPARE } };
}

/** Whoever of these has the prize. */
export function thiefIn(enemies: readonly BattleFighter[], { battle }: Pick<TacticalState, "battle">): BattleFighter | undefined {
  return enemies.find((enemy) => hasPrize(battle, enemy));
}

function middleOf(spots: readonly Point[]): Point {
  const mean = (of: (spot: Point) => number) => spots.reduce((sum, spot) => sum + of(spot), 0) / Math.max(1, spots.length);
  return atHeight({ x: mean(({ x }) => x), z: mean(({ z }) => z) }, mean(heightOf));
}
