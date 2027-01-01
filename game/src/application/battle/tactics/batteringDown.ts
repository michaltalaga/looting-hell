import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { Barrier } from "../../../domain/battle/barrier";
import { barrierBefore, facingBarrier, isBeside, middleOfBarrier } from "../../../domain/battle/barrier";
import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import type { Blow } from "../../../domain/battle/blow";
import { battering, blowDue, followingThrough } from "../../../domain/battle/blow";
import { isComingOut } from "../../../domain/battle/comingOut";
import { inBothHands } from "../../../domain/battle/plunder";
import { metresBetween, METRES_A_STEP } from "../../../domain/battle/point";
import { armsOf, oddsAtThing } from "../../../domain/battle/strikes";
import type { TacticalFact, Way } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { isBeforeDoor } from "../../../domain/battle/wayOutOfDoor";
import type { TacticalContext } from "./tacticalCommands";
import type { TacticalStep } from "./turns";

/** The way each of these goes to a place of their own at what stands in the way of their side, but not before the door in it, while they walk about freely; those with both hands full stay. */
export function waysToBatter({ battle }: TacticalState, fighterIds: readonly BattleFighterId[], barrier: Barrier, { walk }: Pick<TacticalContext, "walk">): readonly Way[] {
  const at = middleOfBarrier(barrier);
  const steps = Math.max(...barrier.grounds.map((ground) => metresBetween(at, ground.at) + ground.width + ground.depth)) / METRES_A_STEP;
  const { doorway } = barrier;
  const able = fighterIds.filter((id) => !inBothHands(battle, { id }));
  return walk.waysWhere(battle, able, (_, cell) => isBeside(barrier, cell) && !(doorway && isBeforeDoor(doorway, cell)), { at, steps });
}

/**
 * The battle with everybody who has got to what stands in their way at it: whoever isn't striking begins to, unless somebody is just
 * coming out of the door in it, or it would be down before they are met. What comes of a blow is known only once it lands (`batteringDown`).
 */
export function atTheBarrier(state: TacticalState, context: Pick<TacticalContext, "tactics" | "playback">): TacticalState {
  const { battle, battering: ids = [] } = state;
  if (battle.fighters.some((fighter) => isComingOut(battle, fighter))) return state;
  return ids.reduce((so, id) => {
    const fighter = findBattleFighter(battle, id);
    const barrier = fighter && barrierBefore(battle, fighter.sideId);
    if (!fighter || !barrier || !isStanding(fighter) || fighter.route.length > 0 || fighter.blow || !isBeside(barrier, fighter.at)) return so;
    const { weapon } = oddsAtThing(state, fighter, context);
    return { ...so, battle: replaceBattleFighter(so.battle, battering(facingBarrier(fighter, barrier), weapon, battle.clock, context.playback.strike(weapon, 0))) };
  }, state);
}

/** A blow at what stands in a side's way that has just landed on it: what harm it did, and whether it is broken down. Pure, as commands are: time does this, not a side. */
export function batteringDown(state: TacticalState, context: Pick<TacticalContext, "tactics" | "random">): TacticalStep | null {
  const { clock } = state.battle;
  const striker = state.battle.fighters.find((fighter) => fighter.blow?.atBarrier && blowDue(fighter, clock));
  if (!striker) return null;
  const through: TacticalState = { ...state, battle: replaceBattleFighter(state.battle, followingThrough(striker, clock)) };
  const events = landed(state, striker, striker.blow as Blow, context);
  return { state: applyTacticalEvents(through, events), events };
}

function landed(state: TacticalState, striker: BattleFighter, { weaponId }: Blow, context: Pick<TacticalContext, "tactics" | "random">): readonly TacticalFact[] {
  const barrier = barrierBefore(state.battle, striker.sideId);
  const weapon = [...armsOf(state, striker, context), context.tactics.unarmed].find(({ id }) => id === weaponId);
  if (!barrier || !weapon) return [];
  const harm = context.tactics.strike(context.tactics.oddsAtThing(weapon, striker), context.random) ?? 0;
  return [
    { type: "battered", fighterId: striker.id, weaponId, harm },
    ...(harm >= barrier.holdsStill ? [{ type: "brokenDown", fighterId: striker.id } as const] : []),
  ];
}
