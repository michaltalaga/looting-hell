import type { BattleFighter, BattleState } from "./battleState";
import { isStanding } from "./battleState";
import { inTheWayFrom } from "./inTheWay";
import type { Walk, WalkLimits } from "./ports/gridSpace";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import type { WalkSituation, WalkStop } from "./ports/walkStop";
import type { Point } from "./point";
import { seenBy } from "./sight";
import type { Effort } from "./ports/turnAllowance";
import { isToBeHad, mayStrike, weaponsFor, weaponsReaching } from "./strikes";
import type { TacticalState } from "./tacticalState";
import type { Trait } from "./trait";
import { placesOfThings, takesUp, thingOn } from "./thingsLying";

/** What a walk goes by. */
type Going = Pick<TacticalKnowledge, "space" | "tactics" | "stops">;

/** Over whoever and whatever is there. */
const ANYWHERE: WalkLimits = { occupied: () => false, stopsAt: () => false };

/**
 * Where a fighter can walk with these steps, as far as their side knows: where others stand there is no room, or of those on
 * their way where they are bound for, they go round what they don't take up, and a walk ends where the battle's `stops` say. An
 * enemy whom nobody of the side sees changes nothing, so no way that is missing gives them away; once on their way, it stops them
 * after all.
 */
export function walksOf(battle: BattleState, fighter: BattleFighter, steps: number, knowledge: Going): readonly Walk[] {
  return knowledge.space.reachable(fighter.at, steps, limitsOf(battle, fighter, knowledge));
}

/** The way a fighter would go to a cell, however many turns that takes, by the same rules; null where none leads there. */
export function wayTo(battle: BattleState, fighter: BattleFighter, cell: Point, knowledge: Going): Walk | null {
  return knowledge.space.nearest(fighter.at, limitsOf(battle, fighter, knowledge), (each) => knowledge.space.sameCell(each, cell));
}

/** Tells of a cell whether a walk ends there, asking every stop. */
export function endsWalk(situation: WalkSituation, stops: readonly WalkStop[]): (cell: Point) => boolean {
  const ends = stops.map((stop) => stop(situation));
  return (cell) => ends.some((endsAt) => endsAt(cell));
}

function limitsOf(battle: BattleState, fighter: BattleFighter, { space, tactics, stops }: Going): WalkLimits {
  const seen = seenBy(battle, fighter.sideId, space, tactics);
  const friends = battle.fighters.filter((other) => other.id !== fighter.id && other.sideId === fighter.sideId && isStanding(other));
  const enemies = battle.fighters.filter((other) => seen.has(other.id));
  const taken = [...friends.map(({ at, route }) => route.at(-1) ?? at), ...enemies.map(({ at }) => at)];
  const isInTheWay = inTheWayFrom(fighter.at, taken, space);
  const isAtThing = space.lyingAt(placesOfThings(battle));
  const goesRound = (cell: Point) => {
    const thing = thingOn(battle, cell, space);
    return thing !== null && !takesUp(battle, fighter, thing, tactics);
  };
  return {
    occupied: (cell: Point) => isInTheWay(cell) || (isAtThing(cell) && goesRound(cell)),
    stopsAt: endsWalk({ battle, walker: fighter, enemies, space, tactics }, stops),
  };
}

/** The standing enemies one of the fighter's weapons reaches from where it stands. */
export function enemiesWithinReach(state: TacticalState, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): readonly BattleFighter[] {
  return state.battle.fighters.filter((other) => other.sideId !== fighter.sideId && isStanding(other) && weaponsReaching(state, fighter, other, knowledge).length > 0);
}

/** Those of them whom the fighter can strike with what they have left, or strike so, where a trait is asked for. */
export function enemiesToStrike(state: TacticalState, fighter: BattleFighter, effort: Effort, knowledge: Pick<TacticalKnowledge, "space" | "tactics" | "traits">, asked?: Trait): readonly BattleFighter[] {
  if (!mayStrike(state, fighter, effort, knowledge)) return [];
  return enemiesWithinReach(state, fighter, knowledge).filter((enemy) => weaponsFor(state, fighter, enemy, knowledge, asked).some((weapon) => isToBeHad(weapon, fighter, effort, knowledge)));
}

/**
 * The walk that brings a fighter to where it is the fewest steps on to somebody or something there, or null where none brings
 * them nearer than they are: steps round houses and all, so nobody waits behind a wall.
 */
export function walkTowards(battle: BattleState, fighter: BattleFighter, goal: Point, steps: number, knowledge: Going): Walk | null {
  const { space } = knowledge;
  if (space.sameCell(goal, fighter.at)) return null;
  const walks = walksOf(battle, fighter, steps, knowledge);
  const right = walks.find(({ to }) => space.sameCell(goal, to));
  if (right) return right;
  // Looked for from there, so that the search ends at the first of them it comes to.
  const ends = new Set([...walks.map(({ to }) => to), space.cellAt(fighter.at) ?? fighter.at]);
  const first = space.nearest(goal, ANYWHERE, (cell) => ends.has(cell), { at: fighter.at, steps });
  if (!first) return null;
  const asNear = new Set(space.reachable(goal, first.steps, ANYWHERE).map(({ to }) => to));
  return asNear.has(space.cellAt(fighter.at) ?? fighter.at) ? null : walks.find(({ to }) => asNear.has(to)) ?? null;
}
