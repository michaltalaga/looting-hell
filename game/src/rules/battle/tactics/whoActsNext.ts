import type { BattleFighter } from "../../../domain/battle/battleState";
import { isInPassage } from "../../../domain/battle/passages";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { armsOf } from "../../../domain/battle/strikes";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { freshEffort, turnLeft } from "../../../domain/battle/turnLeft";
import { enemiesToStrike } from "../../../domain/battle/walks";
import { givingWay } from "./givingWay";
import { goingForThem } from "./goingForThem";

/**
 * Which of those yet to act has the most to do now, the nearest to the enemy first: whoever can strike from where they stand, then
 * whoever is in a doorway or on stairs and gets out of it, as others wait for that, then whoever gets up to somebody in this turn, then
 * whoever gets nearer. Those who can do nothing come last: until then others may have made room for them.
 */
export function whoActsNext(state: TacticalState, ready: readonly BattleFighter[], enemies: readonly BattleFighter[], knowledge: TacticalKnowledge): BattleFighter | undefined {
  const { battle } = state;
  const { space, tactics } = knowledge;
  const gap = ({ at }: BattleFighter) => Math.min(Infinity, ...enemies.map((enemy) => space.distance(at, enemy.at)));
  const nearestFirst = ready.map((fighter) => ({ fighter, gap: gap(fighter) })).toSorted((one, other) => one.gap - other.gap);
  const fresh = (fighter: BattleFighter) => ({ fighterId: fighter.id, did: [] });
  const stepsOf = (fighter: BattleFighter) => turnLeft(battle, fighter, fresh(fighter), knowledge).steps;
  const reach = (fighter: BattleFighter) => stepsOf(fighter) + Math.max(...armsOf(state, fighter, knowledge).map((weapon) => tactics.range(weapon)));
  const getsOn = remembered((fighter: BattleFighter) => goingForThem(state, fighter, stepsOf(fighter), enemies, knowledge));

  const strikes = nearestFirst.find(({ fighter }) => enemiesToStrike(state, fighter, freshEffort(battle, fighter, knowledge), knowledge).some((enemy) => enemies.includes(enemy)));
  const clears = () => nearestFirst.find(({ fighter }) => isInPassage(battle.board, space, fighter.at) && (getsOn(fighter) ?? givingWay(state, fresh(fighter), fighter, enemies, knowledge)) !== null);
  const getsThere = () => nearestFirst.find(({ fighter, gap: far }) => far <= reach(fighter) && getsOn(fighter)?.isThere);
  const getsNearer = () => nearestFirst.find(({ fighter }) => getsOn(fighter) !== null);
  return (strikes ?? clears() ?? getsThere() ?? getsNearer() ?? nearestFirst[0])?.fighter;
}

/** Works something out once for each fighter it is asked of. */
function remembered<T>(work: (fighter: BattleFighter) => T): (fighter: BattleFighter) => T {
  const known = new Map<BattleFighter, T>();
  return (fighter) => {
    if (!known.has(fighter)) known.set(fighter, work(fighter));
    return known.get(fighter) as T;
  };
}
