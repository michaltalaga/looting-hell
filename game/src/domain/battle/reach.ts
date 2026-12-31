import type { BattleFighter } from "./battleState";
import type { Point } from "./point";
import { metresAcross } from "./point";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import type { TacticalState } from "./tacticalState";
import type { Weapon } from "./weapon";

/** The ground that somebody's weapons reach from where they stand: whoever stands on it, they can strike. What lies on it and can be struck or shot across, such as a barrel, is a part of it too, though nobody can stand there. */
export interface GroundInReach {
  /** What they reach by hand. */
  readonly strike: ReachedGround;
  /** What they reach by a shot. */
  readonly shoot: ReachedGround;
}

/** The cells reached, and how far off the furthest of them are: as cells alone they are a circle with corners. */
export interface ReachedGround {
  readonly cells: readonly Point[];
  readonly circles: readonly Circle[];
}

/** All that is no further from a spot over the ground than this, in metres. */
export interface Circle {
  readonly at: Point;
  readonly metres: number;
}

/** The ground that these weapons of a fighter reach from where they stand, cell by cell by the very question the rules ask of an enemy there; `within`: no further than so many metres, whatever they reach. */
export function groundInReach(state: TacticalState, fighter: BattleFighter, arms: readonly Weapon[], knowledge: Pick<TacticalKnowledge, "space" | "tactics">, within = Infinity): GroundInReach {
  const { space, tactics } = knowledge;
  const strike: Point[] = [];
  const shoot: Point[] = [];
  const furthest = Math.max(...arms.map((weapon) => tactics.range(weapon)));
  const across = space.closed.filter((cell) => space.distance(fighter.at, cell) <= furthest);
  for (const cell of [...space.within(fighter.at, furthest), ...across]) {
    if (metresAcross(fighter.at, cell) > within) continue;
    const weapons = tactics.reaching(arms, { battle: state.battle, attacker: fighter, defender: { ...fighter, at: cell }, space });
    if (weapons.some(({ shoots }) => !shoots)) strike.push(cell);
    if (weapons.some(({ shoots }) => shoots)) shoot.push(cell);
  }
  return { strike: aroundOne(fighter.at, strike), shoot: aroundOne(fighter.at, shoot) };
}

/** The ground that any of several reaches. */
export function inReachTogether(grounds: readonly GroundInReach[]): GroundInReach {
  // A cell is the very same point whoever reaches it.
  const all = (of: keyof GroundInReach) => ({ cells: [...new Set(grounds.flatMap((ground) => ground[of].cells))], circles: grounds.flatMap((ground) => ground[of].circles) });
  return { strike: all("strike"), shoot: all("shoot") };
}

const aroundOne = (at: Point, cells: readonly Point[]): ReachedGround => ({ cells, circles: cells.length > 0 ? [{ at, metres: cells.reduce((most, cell) => Math.max(most, metresAcross(at, cell)), 0) }] : [] });
