import type { Missile } from "../model/missile";
import type { BattleFighter, BattleFighterId } from "./battleState";
import { facingTo } from "./battleState";
import type { Weapon } from "./weapon";

/** What a fighter shoots at its target, and when it leaves the weapon, on the battle's clock. */
export interface Shot {
  readonly missile: Missile;
  readonly leavesAt: number;
}

/** A blow a fighter strikes. Its moments are on the battle's clock, in seconds. */
export interface Blow {
  /** Whom it is struck at; the one who strikes it where that is nobody. */
  readonly targetId: BattleFighterId;
  /** Whether it is struck at what stands in the way of their side, and not at anybody. */
  readonly atBarrier?: boolean;
  readonly weaponId: string;
  /** The trait asked for, by id, where it is no plain blow. */
  readonly traitId?: string;
  readonly swungAt: number;
  /** When it reaches its target: only then are the dice rolled and the wounds taken. */
  readonly landsAt: number;
  /** When the fighter is done with it. */
  readonly endsAt: number;
  readonly landed: boolean;
  /** What is shot, where the weapon shoots; it lands as the shot gets to the target. */
  readonly shot?: Shot;
}

/**
 * How long a strike takes, in seconds from its start: until its blow lands, and until the fighter is done with it.
 * These are the battle's own numbers, read from no animation: a view fits its animation to them.
 */
export interface StrikeTiming {
  readonly landsAfter: number;
  readonly endsAfter: number;
  /** What is shot, and how long until it leaves the weapon. */
  readonly shot?: { readonly missile: Missile; readonly leavesAfter: number };
}

/** The fighter as it starts a strike with this weapon at this moment, turned to its target; `traitId` is the trait asked for, if one is. */
export function swinging(fighter: BattleFighter, target: BattleFighter, { id: weaponId }: Pick<Weapon, "id">, clock: number, { landsAfter, endsAfter, shot }: StrikeTiming, traitId?: string): BattleFighter {
  const blow: Blow = { targetId: target.id, weaponId, ...(traitId !== undefined && { traitId }), swungAt: clock, landsAt: clock + landsAfter, endsAt: clock + endsAfter, landed: false, ...(shot && { shot: { missile: shot.missile, leavesAt: clock + shot.leavesAfter } }) };
  return { ...turnedTo(fighter, target), activity: "striking", blow };
}

/** The fighter as they call somebody with a weapon, as by ringing a bell: they swing it, but at nobody, so there is nothing to land. */
export function calling(fighter: BattleFighter, { id: weaponId }: Pick<Weapon, "id">, clock: number, { landsAfter, endsAfter }: StrikeTiming, traitId: string): BattleFighter {
  return { ...fighter, route: [], activity: "striking", blow: { targetId: fighter.id, weaponId, traitId, swungAt: clock, landsAt: clock + landsAfter, endsAt: clock + endsAfter, landed: true } };
}

/** The fighter, turned to what stands in the way of their side, as they start a strike at that. */
export function battering(fighter: BattleFighter, { id: weaponId }: Pick<Weapon, "id">, clock: number, { landsAfter, endsAfter }: StrikeTiming): BattleFighter {
  return { ...fighter, activity: "striking", blow: { targetId: fighter.id, atBarrier: true, weaponId, swungAt: clock, landsAt: clock + landsAfter, endsAt: clock + endsAfter, landed: false } };
}

/** When the fighter's own part of a blow is done: its weapon lands, or what it shoots leaves. */
export function letGoAt({ shot, landsAt }: Blow): number {
  return shot?.leavesAt ?? landsAt;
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

/** The fighter who strikes at nobody any more: with a fight on, what stands in their way can wait. */
export function notBattering(fighter: BattleFighter): BattleFighter {
  return fighter.blow?.atBarrier ? notStriking(fighter) : fighter;
}

/** The fighter with whatever blow it was striking called off. */
export function notStriking(fighter: BattleFighter): BattleFighter {
  return fighter.blow ? { ...fighter, blow: null, activity: "idle" } : fighter;
}
