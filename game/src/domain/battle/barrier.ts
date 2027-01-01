import type { BattleFighter, BattleState, SideId } from "./battleState";
import { facingTo } from "./battleState";
import type { Footprint } from "./footprint";
import { distanceTo, nearestOn } from "./footprint";
import type { Point } from "./point";

/** Something that stands in a side's way, by what it is called and the prop it is drawn as: all of that prop on the board is one of it, as the two leaves of a gate are. */
export interface BarrierKind {
  readonly propId: string;
  /** Its name with an article, such as "the gate of Hell", as it stands within a sentence. */
  readonly name: string;
  /** The damage it takes before it gives way. */
  readonly holds: number;
}

/** What one side has come to break down. */
export interface Barrier extends BarrierKind {
  readonly sideId: SideId;
  /** The ground that each part of it stands on. */
  readonly grounds: readonly Footprint[];
  /** What is left of what it holds; none: it is broken down. */
  readonly holdsStill: number;
  /** Where whoever struck it last stood; none: nobody has. */
  readonly struckFrom?: Point;
}

/** As far as an arm and a weapon reach, in metres: whoever is no further off strikes it. */
const WITHIN_ARMS_REACH = 1.2;

type Barred = Pick<BattleState, "barrier">;

/** What a side has still to break down; null where it came for no such thing, or has done so. */
export function barrierBefore({ barrier }: Barred, sideId: SideId): Barrier | null {
  return barrier?.sideId === sideId && barrier.holdsStill > 0 ? barrier : null;
}

/** Whether a side came to break something down and has. */
export function isBrokenDown({ barrier }: Barred, sideId: SideId): boolean {
  return barrier?.sideId === sideId && barrier.holdsStill <= 0;
}

/** Whether somebody here is near enough to strike it. */
export function isBeside({ grounds }: Pick<Barrier, "grounds">, at: Point): boolean {
  return grounds.some((ground) => distanceTo(ground, at) <= WITHIN_ARMS_REACH);
}

/** Its middle. */
export function middleOfBarrier({ grounds }: Pick<Barrier, "grounds">): Point {
  const mean = (along: "x" | "z") => grounds.reduce((sum, { at }) => sum + at[along], 0) / grounds.length;
  return { x: mean("x"), z: mean("z") };
}

/** The fighter turned to what of it is nearest to them. */
export function facingBarrier(fighter: BattleFighter, { grounds }: Pick<Barrier, "grounds">): BattleFighter {
  const [nearest] = grounds.toSorted((one, other) => distanceTo(one, fighter.at) - distanceTo(other, fighter.at));
  return nearest ? { ...fighter, facing: facingTo(fighter.at, nearestOn(nearest, fighter.at)) } : fighter;
}
