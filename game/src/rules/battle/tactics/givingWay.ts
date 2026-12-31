import { clearWay } from "../../../domain/battle/approach";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { isInPassage } from "../../../domain/battle/passages";
import type { Point } from "../../../domain/battle/point";
import type { Walk } from "../../../domain/battle/ports/gridSpace";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { Activation, TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf, having, isInFight } from "../../../domain/battle/tacticalState";
import { turnLeft } from "../../../domain/battle/turnLeft";
import { enemiesToStrike, walksOf } from "../../../domain/battle/walks";
import { toStrike } from "./goingForThem";

/**
 * Where whoever stands in a doorway or on stairs steps so that a friend gets by who has no other way to the enemy: only to where
 * they can do as much there, strike or at least have the enemy within reach, if they do so now. Null where they are in nobody's way, or
 * where nobody would gain by it, as when they hold the passage alone against somebody beyond it.
 */
export function givingWay(state: TacticalState, activation: Activation, acting: BattleFighter, enemies: readonly BattleFighter[], knowledge: TacticalKnowledge): Point | null {
  const { battle } = state;
  const { space } = knowledge;
  const isInOthersWay = (cell: Point) => isInPassage(battle.board, space, cell);
  const { steps, effort } = turnLeft(battle, acting, activation, knowledge);
  if (steps < space.leastWalk || !isInOthersWay(acting.at)) return null;
  const way = wayBehind(state, acting, enemies, knowledge);
  if (!way) return null;
  const { suits: has } = toStrike(state, acting, enemies, knowledge);
  const strikesThere = (walk: Walk) => enemiesToStrike(state, { ...acting, at: walk.to }, turnLeft(battle, acting, having(activation, { type: "walk", steps: walk.steps }), knowledge).effort, knowledge).length > 0;
  const does = enemiesToStrike(state, acting, effort, knowledge).length > 0 ? strikesThere : has(acting.at) ? ({ to }: Walk) => has(to) : () => true;
  const isOnWay = space.crowding(way.route);
  return walksOf(battle, acting, steps, knowledge).find((walk) => !isInOthersWay(walk.to) && !isOnWay(walk.to) && does(walk))?.to ?? null;
}

/** The way that a friend who can strike nobody would have to the enemy if this one weren't in it; null where all get there anyhow, or none would. */
function wayBehind(state: TacticalState, acting: BattleFighter, enemies: readonly BattleFighter[], knowledge: TacticalKnowledge): Walk | null {
  const { battle } = state;
  for (const friend of fightersOf(state, acting.sideId)) {
    if (friend.id === acting.id || !isInFight(state, friend)) continue;
    const aim = toStrike(state, friend, enemies, knowledge);
    if (aim.suits(friend.at) || clearWay(battle, friend, aim, knowledge)) continue;
    const way = clearWay(battle, friend, aim, knowledge, acting);
    if (way) return way;
  }
  return null;
}
