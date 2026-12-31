import type { BattleFighter, BattleState } from "./battleState";
import { isStanding } from "./battleState";
import { isInPassage } from "./passages";
import type { Point } from "./point";
import type { Walk, WalkLimits, Whereabouts } from "./ports/gridSpace";
import type { Going } from "./walks";
import { limitsOf } from "./walks";

/** How many turns further a way round may be than the one that is taken by friends before it is better to wait for those. */
const PATIENCE = 2;
/** How many steps further somebody goes so as not to stop in a passage, where they get just as much done out of it. */
const ASIDE = 2;

/** Over whoever and whatever is there. */
const ANYWHERE: WalkLimits = { occupied: () => false, stopsAt: () => false };

/** What somebody sets out for: the places where they can do it, and where all of those lie, by which a way there is found far sooner. */
export interface Aim {
  readonly suits: (cell: Point) => boolean;
  readonly lie: Whereabouts;
}

/** What somebody can walk now toward a place that suits them, and whether they get there with it. */
export interface Approach {
  readonly walk: Walk;
  readonly isThere: boolean;
}

/** Where a way leads in the end, how many steps it takes, and whom or what it goes round. */
interface Way extends Pick<Walk, "to" | "steps"> {
  readonly round: WalkLimits["occupied"];
}

/**
 * How somebody gets on, with these steps, toward the nearest place that suits them: round whoever stands in the way where that isn't
 * too far, else up behind them, to wait there. Nobody stops in a doorway or on stairs where others have to come through, but to do
 * there what they came for, or where the way is so long that they get no further. Null where they are in such a place already, or can only wait.
 */
export function approach(battle: BattleState, fighter: BattleFighter, steps: number, aim: Aim, knowledge: Going): Approach | null {
  const { space } = knowledge;
  const { suits } = aim;
  if (suits(space.cellAt(fighter.at) ?? fighter.at)) return null;
  const limits = limitsOf(battle, fighter, knowledge);
  const walks = space.reachable(fighter.at, steps, limits);
  const isInOthersWay = (cell: Point) => isInPassage(battle.board, space, cell);
  const nearest = walks.find(({ to }) => suits(to));
  if (nearest) {
    const isAside = ({ to, steps: far }: Walk) => far <= nearest.steps + ASIDE && !isInOthersWay(to) && suits(to);
    return { walk: isInOthersWay(nearest.to) ? walks.find(isAside) ?? nearest : nearest, isThere: true };
  }
  const clear = clearWay(battle, fighter, aim, knowledge);
  const way = clear ? wayOf(clear, limits) : wayThrough(fighter, aim, knowledge);
  if (!way || walks.length === 0) return null;
  const ends = new Map(walks.map((walk) => [walk.to, walk]));
  // Looked for from there, so that the search ends at the first of them it comes to.
  const furthestOn = (may: (cell: Point) => boolean) => space.nearest(way.to, { ...ANYWHERE, occupied: way.round }, (cell) => ends.has(cell) && may(cell), { at: fighter.at, steps });
  const getsOn = (end: Walk | null) => (end && end.steps <= way.steps - space.leastWalk ? ends.get(end.to) : undefined);
  // Those who have to wait never do it in the way of whoever they wait for.
  const walk = getsOn(furthestOn((cell) => !isInOthersWay(cell))) ?? (clear ? getsOn(furthestOn(() => true)) : undefined);
  return walk ? { walk, isThere: false } : null;
}

/**
 * The whole way to the nearest place that suits a fighter and round everybody, or everybody but one of their own, however many turns it
 * takes; null where none leads there, or one so long that it is better to wait for others to be out of the shorter one.
 */
export function clearWay(battle: BattleState, fighter: BattleFighter, aim: Aim, knowledge: Going, butFor?: BattleFighter): Walk | null {
  const clear = knowledge.space.nearest(fighter.at, limitsOf(battle, fighter, knowledge, butFor), aim.suits, aim.lie);
  const detour = PATIENCE * knowledge.tactics.means(fighter, battle).steps;
  if (!clear || clear.steps <= detour) return clear;
  const through = wayThrough(fighter, aim, knowledge);
  return through && clear.steps - through.steps > detour ? null : clear;
}

/** The way there as if nobody stood in it. */
function wayThrough(fighter: BattleFighter, { suits, lie }: Aim, { space }: Going): Way | null {
  const way = space.nearest(fighter.at, ANYWHERE, suits, lie);
  return way && wayOf(way, ANYWHERE);
}

const wayOf = ({ to, steps }: Walk, { occupied }: WalkLimits): Way => ({ to, steps, round: occupied });

/**
 * The walk that brings a fighter nearer to somebody or something there, to it or right beside whoever stands on it, or null where
 * none does: steps round houses and all, so nobody waits behind a wall.
 */
export function walkTowards(battle: BattleState, fighter: BattleFighter, goal: Point, steps: number, knowledge: Going): Walk | null {
  const { space } = knowledge;
  const isTaken = battle.fighters.some((other) => other.id !== fighter.id && isStanding(other) && space.crowds(other.at, goal));
  const suits = (cell: Point) => space.sameCell(goal, cell) || (isTaken && space.touches(goal, cell));
  return approach(battle, fighter, steps, { suits, lie: { at: goal, steps: 1 } }, knowledge)?.walk ?? null;
}
