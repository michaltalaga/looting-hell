import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter, BattleState } from "../../../domain/battle/battleState";
import { facingTo, findBattleFighter, isStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import { withHandsFree } from "../../../domain/battle/plunder";
import type { Point } from "../../../domain/battle/point";
import { isSameSpot, metresBetween } from "../../../domain/battle/point";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Stop, TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { enemiesWithinReach } from "../../../domain/battle/walks";
import type { TacticalContext } from "./tacticalCommands";
import type { TacticalStep } from "./turns";
import { afterActivation } from "./turns";

/**
 * Somebody about to come next to an enemy, though their way in the fight goes on past it, or finding one where they were to go,
 * behind a door they opened: they hadn't seen them as they set out. Their walk ends there, and whoever else of their side is on the way stops at the nearest cell, so that the side can think again.
 * Pure, as commands are: time does this, not a side.
 */
export function stoppingShort(state: TacticalState, { space, walk, playback }: TacticalContext): TacticalStep | null {
  const walking = state.battle.fighters.filter((fighter) => isStanding(fighter) && fighter.route.length > 0);
  const first = walking.find((fighter) => stopOf(fighter, state.battle, space));
  const beside = first && stopOf(first, state.battle, space);
  if (!first || !beside) return null;
  const others = walking.filter(({ id, sideId }) => id !== first.id && sideId === first.sideId);
  const cells = walk.cellsFor(replaceBattleFighter(state.battle, { ...first, at: beside }), others.map(({ id }) => id));
  const cellOf = (fighter: BattleFighter) => (fighter.id === first.id ? beside : (cells.get(fighter.id) ?? fighter.at));
  const stops = [first, ...others].map((fighter): Stop => {
    const at = cellOf(fighter);
    const next = fighter.route[0] as Point;
    const goesOn = space.sameCell(at, next) ? space.stepsAlong(fighter.at, [next]) : 0;
    return { fighterId: fighter.id, at, facing: isSameSpot(fighter.at, at) ? fighter.facing : facingTo(fighter.at, at), steps: space.stepsAlong(fighter.at, fighter.route) - goesOn };
  });
  const events: readonly TacticalFact[] = [{ type: "stoppedShort", by: first.id, stops }];
  const stopped = applyTacticalEvents(state, events);
  const battle = [first, ...others].filter((fighter) => !isSameSpot(fighter.at, cellOf(fighter))).reduce((so, fighter) => replaceBattleFighter(so, { ...fighter, route: [cellOf(fighter)], activity: playback.gait() }), stopped.battle);
  return { state: { ...stopped, battle }, events };
}

/** The cell where an enemy ends somebody's walk before its time, if one does: the next on their way where it is beside one, or the one they are in where one stands on the next, as soon as nothing is between the two. */
function stopOf({ at, sideId, route: [next, ...on] }: BattleFighter, { fighters }: BattleState, space: GridSpace): Point | null {
  if (!next) return null;
  const enemies = fighters.filter((other) => other.sideId !== sideId && isStanding(other));
  const inTheWay = enemies.find((enemy) => space.crowds(enemy.at, next) && metresBetween(enemy.at, next) < metresBetween(enemy.at, at));
  if (inTheWay) return space.touches(at, inTheWay.at) ? space.cellAt(at) : null;
  return on.length > 0 && enemies.some((enemy) => space.holdsUp(enemy.at, at, next)) ? next : null;
}

/** The fighter acting has got where they walked with no steps left and nobody to strike: they have acted, without the player having to say so. Known only once they are there, as only there do they see whom they can reach. */
export function walkedOut(state: TacticalState, context: TacticalContext): TacticalStep | null {
  const { activation, battle } = state;
  const fighter = activation && findBattleFighter(battle, activation.fighterId);
  if (!fighter || fighter.route.length > 0 || fighter.blow || !isUsedUp(state, context)) return null;
  const events = afterActivation(state, fighter.id, context.turns);
  return { state: applyTacticalEvents(state, events), events };
}

/** Whether the fighter acting has walked and can do nothing more: no steps left, and nobody within reach from where they stand, nor would there be if they put down what is in both their hands. */
export function isUsedUp(state: TacticalState, context: TacticalContext): boolean {
  const { activation, battle } = state;
  const fighter = activation && findBattleFighter(battle, activation.fighterId);
  if (!fighter || activation.struck || activation.walked === 0 || context.tactics.steps(fighter, battle) - activation.walked >= context.space.leastWalk) return false;
  return enemiesWithinReach({ ...state, battle: withHandsFree(battle) }, fighter, context).length === 0;
}
