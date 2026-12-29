import type { BattleFighter } from "./battleState";
import type { Point } from "./point";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import { armsOf, weaponsReaching } from "./strikes";
import type { TacticalState } from "./tacticalState";

/** The ground that somebody's weapons reach from where they stand: whoever stands on it, they can strike. What lies on it and can be struck or shot across, such as a barrel, is a part of it too, though nobody can stand there. */
export interface GroundInReach {
  /** The cells they reach by hand. */
  readonly strike: readonly Point[];
  /** The cells they reach by a shot. */
  readonly shoot: readonly Point[];
}

/** The ground that this one's weapons reach from where they stand, cell by cell by the very question the rules ask of an enemy there. */
export function groundInReach(state: TacticalState, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "space" | "tactics">): GroundInReach {
  const { space, tactics } = knowledge;
  const strike: Point[] = [];
  const shoot: Point[] = [];
  const furthest = Math.max(...armsOf(state, fighter, knowledge).map((weapon) => tactics.range(weapon)));
  const across = space.closed.filter((cell) => space.distance(fighter.at, cell) <= furthest);
  for (const cell of [...space.within(fighter.at, furthest), ...across]) {
    const weapons = weaponsReaching(state, fighter, { ...fighter, at: cell }, knowledge);
    if (weapons.some(({ shoots }) => !shoots)) strike.push(cell);
    if (weapons.some(({ shoots }) => shoots)) shoot.push(cell);
  }
  return { strike, shoot };
}

/** The ground that any of several reaches. */
export function inReachTogether(grounds: readonly GroundInReach[]): GroundInReach {
  // A cell is the very same point whoever reaches it.
  const all = (of: keyof GroundInReach) => [...new Set(grounds.flatMap((ground) => ground[of]))];
  return { strike: all("strike"), shoot: all("shoot") };
}
