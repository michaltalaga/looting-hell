import type { BattleFighter } from "./battleState";
import { findBattleFighter, isStanding } from "./battleState";
import { goesByPermit } from "./permit";
import type { Point } from "./point";
import type { GridSpace } from "./ports/gridSpace";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import type { TacticalState } from "./tacticalState";
import type { Weapon } from "./weapon";

/** Whoever goes to see what they heard goes on there though the next noise is heard from this many cells beside it. */
const SAME_PLACE = 4;

/** Those of a group who hear something, and which of them is the nearest. */
export interface Hearers {
  readonly nearest: BattleFighter;
  readonly who: readonly BattleFighter[];
}

/** Those who keep watch and know of nobody yet who would hear this weapon used on this cell, group by group, but for those on their way there already. */
export function hearersOf(state: TacticalState, weapon: Weapon, from: Point, { space, tactics }: Pick<TacticalKnowledge, "space" | "tactics">): readonly Hearers[] {
  return state.watches.flatMap((watch): readonly Hearers[] => {
    const who = unawareOf(state, watch);
    const [nearest] = who.toSorted((one, other) => space.distance(one.at, from) - space.distance(other.at, from));
    if (!nearest || space.distance(nearest.at, from) > tactics.loudness(weapon) || isGoingThere(state, nearest, from, space)) return [];
    return [{ nearest, who }];
  });
}

/** Those of a group who still know of nobody, but for whoever goes by a permit alone: they stay where they are. */
export function unawareOf(state: TacticalState, who: readonly string[]): readonly BattleFighter[] {
  return who.flatMap((id) => findBattleFighter(state.battle, id) ?? []).filter((fighter) => isStanding(fighter) && state.unaware.includes(fighter.id) && !goesByPermit(state, fighter.id));
}

function isGoingThere({ alarms = [] }: TacticalState, { id }: BattleFighter, from: Point, space: GridSpace): boolean {
  return alarms.some((alarm) => alarm.who.includes(id) && space.distance(alarm.from, from) <= SAME_PLACE);
}
