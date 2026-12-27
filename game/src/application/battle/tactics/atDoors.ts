import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { comesThrough, findDoor, isAtDoor, isDoorOpen, isDoorwayFree, turning } from "../../../domain/battle/doors";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { TacticalStep } from "./turns";

/**
 * What those at doors do there now, if anybody does anything: whoever is about to come through a closed one opens it, and whoever
 * was sent to one opens or closes it once there. Pure, as commands are: time does this, not a side.
 */
export function atDoors(state: TacticalState, { space }: Pick<TacticalKnowledge, "space">): TacticalStep | null {
  const passing = comesThrough(state.battle);
  const event: TacticalFact | null = passing ? { type: "doorOpened", doorId: passing.door.id, by: passing.fighter.id } : doneErrand(state, space);
  return event && { state: applyTacticalEvents(state, [event]), events: [event] };
}

/** The door that somebody sent to it turns now: one is closed only once nobody is in its way. */
function doneErrand({ battle, errands = {} }: TacticalState, space: TacticalKnowledge["space"]): TacticalFact | null {
  for (const [fighterId, { doorId, opens }] of Object.entries(errands)) {
    const [fighter, door] = [findBattleFighter(battle, fighterId), findDoor(battle, doorId)];
    if (!fighter || !door || isDoorOpen(battle, door) === opens) continue;
    if (!isStanding(fighter) || fighter.route.length > 0 || fighter.blow || !isAtDoor(door, fighter.at, space)) continue;
    if (opens || isDoorwayFree(door, battle)) return turning(door, fighter, battle);
  }
  return null;
}
