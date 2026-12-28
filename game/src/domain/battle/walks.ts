import type { BattleFighter, BattleState } from "./battleState";
import { isStanding } from "./battleState";
import type { Walk, WalkLimits } from "./ports/gridSpace";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import type { Point } from "./point";
import { metresBetween } from "./point";
import { seenBy } from "./sight";
import { weaponsReaching } from "./strikes";
import type { TacticalState } from "./tacticalState";
import { takesUp, thingOn } from "./thingsLying";

/** Over whoever and whatever is there. */
const ANYWHERE: WalkLimits = { occupied: () => false, stopsAt: () => false };

/**
 * Where a fighter can walk with these steps, as far as their side knows: where others stand there is no room, or of those on
 * their way where they are bound for, and coming next to an enemy ends a walk (its zone of control). An enemy whom nobody of
 * the side sees changes nothing, so no way that is missing gives them away; whoever comes next to one stops there after all.
 * Coming to something that they take up ends a walk too; anybody else goes round it.
 */
export function walksOf(battle: BattleState, fighter: BattleFighter, steps: number, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): readonly Walk[] {
  return knowledge.space.reachable(fighter.at, steps, limitsOf(battle, fighter, knowledge));
}

/** The way a fighter would go to a cell, however many turns that takes, by the same rules; null where none leads there. */
export function wayTo(battle: BattleState, fighter: BattleFighter, cell: Point, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): Walk | null {
  return knowledge.space.nearest(fighter.at, limitsOf(battle, fighter, knowledge), (each) => knowledge.space.sameCell(each, cell));
}

function limitsOf(battle: BattleState, fighter: BattleFighter, { space, tactics }: Pick<TacticalKnowledge, "space" | "tactics">): WalkLimits {
  const seen = seenBy(battle, fighter.sideId, space, tactics);
  const friends = battle.fighters.filter((other) => other.id !== fighter.id && other.sideId === fighter.sideId && isStanding(other));
  const enemies = battle.fighters.filter((other) => seen.has(other.id));
  const taken = [...friends.map(({ at, route }) => route.at(-1) ?? at), ...enemies.map(({ at }) => at)];
  // Whoever stands too near to somebody already may still walk away from them.
  const isInTheWay = (other: Point, cell: Point) => space.crowds(other, cell) && metresBetween(other, cell) < metresBetween(other, fighter.at);
  return {
    occupied: (cell: Point) => {
      const thing = thingOn(battle, cell, space);
      return taken.some((other) => isInTheWay(other, cell)) || (thing !== null && !takesUp(battle, fighter, thing, tactics));
    },
    stopsAt: (cell: Point) => enemies.some((enemy) => space.holdsUp(enemy.at, fighter.at, cell)) || thingOn(battle, cell, space) !== null,
  };
}

/** The standing enemies one of the fighter's weapons reaches from where it stands. */
export function enemiesWithinReach(state: TacticalState, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): readonly BattleFighter[] {
  return state.battle.fighters.filter((other) => other.sideId !== fighter.sideId && isStanding(other) && weaponsReaching(state, fighter, other, knowledge).length > 0);
}

/**
 * The walk that brings a fighter to where it is the fewest steps on to somebody or something there, or null where none brings
 * them nearer than they are: steps round houses and all, so nobody waits behind a wall.
 */
export function walkTowards(battle: BattleState, fighter: BattleFighter, goal: Point, steps: number, { space, tactics }: Pick<TacticalKnowledge, "space" | "tactics">): Walk | null {
  if (space.sameCell(goal, fighter.at)) return null;
  const walks = walksOf(battle, fighter, steps, { space, tactics });
  const right = walks.find(({ to }) => space.sameCell(goal, to));
  if (right) return right;
  // Looked for from there, so that the search ends at the first of them it comes to.
  const ends = new Set([...walks.map(({ to }) => to), space.cellAt(fighter.at) ?? fighter.at]);
  const first = space.nearest(goal, ANYWHERE, (cell) => ends.has(cell));
  if (!first) return null;
  const asNear = new Set(space.reachable(goal, first.steps, ANYWHERE).map(({ to }) => to));
  return asNear.has(space.cellAt(fighter.at) ?? fighter.at) ? null : walks.find(({ to }) => asNear.has(to)) ?? null;
}
