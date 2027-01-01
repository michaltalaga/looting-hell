import type { BattleFighter } from "./battleState";
import { facingTo, findBattleFighter, isStanding } from "./battleState";
import { isComingOut } from "./comingOut";
import { goesByPermit } from "./permit";
import type { Point } from "./point";
import type { GridSpace } from "./ports/gridSpace";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import type { TacticalState } from "./tacticalState";
import type { Weapon } from "./weapon";

/** Whoever goes to see what they heard goes on there though the next noise is heard from this many cells beside it. */
const SAME_PLACE = 4;

/** Looking no further aside than this from where something is heard, in radians, somebody looks there already. */
const LOOKS_THERE = Math.PI / 6;

/** Those of a group who hear something, and which of them is the nearest. */
export interface Hearers {
  readonly nearest: BattleFighter;
  readonly who: readonly BattleFighter[];
  /** Whether they keep something there and don't leave it, whatever they hear. */
  readonly stay: boolean;
}

/** Those who keep watch and know of nobody yet who would hear this weapon used on this cell, group by group, the nearest first, but for those on their way there already, or still on their way out of a door. */
export function hearersOf(state: TacticalState, weapon: Weapon, from: Point, { space, tactics }: Pick<TacticalKnowledge, "space" | "tactics">): readonly Hearers[] {
  const far = ({ nearest }: Hearers) => space.distance(nearest.at, from);
  const hearers = state.watches.flatMap((watch): readonly Hearers[] => {
    const who = unawareOf(state, watch).filter((fighter) => !isComingOut(state.battle, fighter));
    const [nearest] = who.toSorted((one, other) => space.distance(one.at, from) - space.distance(other.at, from));
    if (!nearest || space.distance(nearest.at, from) > tactics.loudness(weapon) || isGoingThere(state, nearest, from, space)) return [];
    return [{ nearest, who, stay: who.some(({ id }) => state.keeping?.includes(id)) }];
  });
  return hearers.toSorted((one, other) => far(one) - far(other));
}

/** Those of a group who still know of nobody, but for whoever goes by a permit alone: they stay where they are. */
export function unawareOf(state: TacticalState, who: readonly string[]): readonly BattleFighter[] {
  return who.flatMap((id) => findBattleFighter(state.battle, id) ?? []).filter((fighter) => isStanding(fighter) && state.unaware.includes(fighter.id) && !goesByPermit(state, fighter.id));
}

/** Those of these who stand and look another way than to where something is heard. */
export function lookingElsewhere(who: readonly BattleFighter[], from: Point): readonly BattleFighter[] {
  return who.filter(({ at, facing, route }) => {
    const there = facingTo(at, from);
    return route.length === 0 && Math.hypot(there.x, there.z) > 0 && Math.abs(Math.atan2(facing.x * there.z - facing.z * there.x, facing.x * there.x + facing.z * there.z)) > LOOKS_THERE;
  });
}

function isGoingThere({ alarms = [] }: TacticalState, { id }: BattleFighter, from: Point, space: GridSpace): boolean {
  return alarms.some((alarm) => alarm.who.includes(id) && space.distance(alarm.from, from) <= SAME_PLACE);
}
