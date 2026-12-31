import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter, BattleState } from "../../../domain/battle/battleState";
import { facingTo, findBattleFighter, isStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import { isDoorShutBetween } from "../../../domain/battle/doors";
import type { Point } from "../../../domain/battle/point";
import { isSameSpot, metresBetween } from "../../../domain/battle/point";
import type { Stop, TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { endsWalk } from "../../../domain/battle/walks";
import type { TacticalContext } from "./tacticalCommands";
import type { TacticalStep } from "./turns";
import { afterActivation, isUsedUp } from "./turns";

/**
 * Somebody about to come next to an enemy, though their way in the fight goes on past it, or finding one where they were to go,
 * behind a door they opened: they hadn't seen them as they set out. Their walk ends there, and whoever else of their side is on the way stops at the nearest cell, so that the side can think again.
 * Pure, as commands are: time does this, not a side.
 */
export function stoppingShort(state: TacticalState, context: TacticalContext): TacticalStep | null {
  const { space, walk, playback } = context;
  const walking = state.battle.fighters.filter((fighter) => isStanding(fighter) && fighter.route.length > 0 && fighter.activity !== "reeling");
  const first = walking.find((fighter) => stopOf(fighter, state.battle, context));
  const beside = first && stopOf(first, state.battle, context);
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

/** Where somebody's walk ends before its time, if it does: at the next cell of their way where one of the battle's stops ends it, such as an enemy beside it, or here where one stands on the next; one behind a closed door is found only once it is open. */
function stopOf(walker: BattleFighter, battle: BattleState, context: TacticalContext): Point | null {
  const { space, tactics, stops } = context;
  const { at, sideId, route: [next, ...on] } = walker;
  if (!next) return null;
  const enemies = battle.fighters.filter((other) => other.sideId !== sideId && isStanding(other));
  const inTheWay = enemies.find((enemy) => space.crowds(enemy.at, next) && metresBetween(enemy.at, next) < metresBetween(enemy.at, at));
  if (inTheWay && isDoorShutBetween(battle, at, inTheWay.at)) return null;
  if (inTheWay) return placeAbout(walker, battle, context);
  return on.length > 0 && endsWalk({ battle, walker, enemies, space, tactics }, stops)(next) ? next : null;
}

/** Where somebody who stops on their way comes to stand: right here, or in the middle of a cell where there are such; in somebody's way, as right behind a door just opened, or in a doorway, at the nearest place with room. */
function placeAbout({ id, at }: BattleFighter, battle: BattleState, { space, walk }: TacticalContext): Point | null {
  const here = space.isSeamless ? at : space.cellAt(at);
  const isRoom = here !== null && space.isOpen(here) && !battle.fighters.some((other) => other.id !== id && isStanding(other) && space.crowds(other.at, here));
  return isRoom ? here : (walk.cellsFor(battle, [id]).get(id) ?? here);
}

/** The fighter acting has got where they walked and can do nothing more: they have acted, without the player having to say so. Known only once they are there, as only there do they see whom they can reach. */
export function walkedOut(state: TacticalState, context: TacticalContext): TacticalStep | null {
  const { activation, battle } = state;
  const fighter = activation && findBattleFighter(battle, activation.fighterId);
  if (!fighter || fighter.route.length > 0 || fighter.blow || !isUsedUp(state, context)) return null;
  const events = afterActivation(state, fighter.id, context);
  return { state: applyTacticalEvents(state, events), events };
}
