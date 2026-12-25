import type { BattleFighter, BattleFighterId } from "./battleState";
import { facingTo } from "./battleState";

/** A blow a fighter strikes. Its moments are on the battle's clock, in seconds. */
export interface Blow {
  readonly targetId: BattleFighterId;
  readonly swungAt: number;
  /** When it reaches its target: only then are the dice rolled and the wounds taken. */
  readonly landsAt: number;
  /** When the fighter is done with it. */
  readonly endsAt: number;
  readonly landed: boolean;
}

/**
 * How long a strike takes, in seconds from its start: until its blow lands, and until the fighter is done with it.
 * These are the battle's own numbers, read from no animation: a view fits its animation to them.
 */
export interface StrikeTiming {
  readonly landsAfter: number;
  readonly endsAfter: number;
}

/** The fighter as it starts a strike at this moment, turned to its target. */
export function swinging(fighter: BattleFighter, target: BattleFighter, clock: number, { landsAfter, endsAfter }: StrikeTiming): BattleFighter {
  return { ...turnedTo(fighter, target), activity: "striking", blow: { targetId: target.id, swungAt: clock, landsAt: clock + landsAfter, endsAt: clock + endsAfter, landed: false } };
}

/** The fighter turned to another: one who strikes to its target, and the target to whoever comes at it. */
export function turnedTo(fighter: BattleFighter, other: BattleFighter): BattleFighter {
  return { ...fighter, facing: facingTo(fighter.at, other.at) };
}

/** The fighter's blow, if it hasn't landed yet and its moment has come. */
export function blowDue({ blow }: BattleFighter, clock: number): Blow | null {
  return blow && !blow.landed && blow.landsAt <= clock ? blow : null;
}

/** The fighter once its blow has landed: it follows through until the strike ends, which may be by this moment too. */
export function followingThrough(fighter: BattleFighter, clock: number): BattleFighter {
  return fighter.blow ? doneStriking({ ...fighter, blow: { ...fighter.blow, landed: true } }, clock) : fighter;
}

/** The fighter at this moment: standing idle again if its strike is over. */
export function doneStriking(fighter: BattleFighter, clock: number): BattleFighter {
  return fighter.blow?.landed && fighter.blow.endsAt <= clock ? { ...fighter, blow: null, activity: "idle" } : fighter;
}

/** The fighter with whatever blow it was striking called off. */
export function notStriking(fighter: BattleFighter): BattleFighter {
  return fighter.blow ? { ...fighter, blow: null, activity: "idle" } : fighter;
}
