import type { GroundPoint, Standing } from "../../road/ground";
import type { Route, Stands } from "../carrying";
import type { Deed, Two } from "../carrying/deed";
import type { Bearer, Bearers, Litter } from "../stretcher";
import type { Obstacle } from "../wayRound";

/** Where two with a stretcher stop on their way, and what they do there before they go on. */
export interface Stop {
  /** How far along the way the one in front stands then, in metres: less far than the stop before, and they go back to it. */
  readonly along: number;
  doneBy(two: Two): Deed;
}

/** Something that goes wrong with a stretcher on its way, and what they do about it. */
export interface Mishap {
  /** Where it takes them, one after another, before they go on to where they are bound. */
  readonly stops: readonly Stop[];
  /** From here on along the way, in metres, no other way will do for them until it is over. */
  readonly begins: number;
  /** Between these places along the way something is in the air: whoever crosses their way, they can't stop there. */
  readonly inTheAir: { readonly from: number; readonly to: number };
  /** Where somebody comes to lie on the ground until it is over, whom others have to go round; the head is where the front of the stretcher was. */
  readonly lies: Standing;
  /** Where the two stand beside the way to see to them, which nobody else is to take until it is over. */
  readonly beside: Stands;
  /** What there is to be seen of it as they walk: on their way to the stop of this number, so far along. */
  asTheyWalk(stop: number, along: number): MishapSoFar;
}

/** A moment of it. */
export interface MishapSoFar extends Pick<Litter, "tips"> {
  /** Other moves laid over their steps, in this order, each by this share. */
  readonly laidOver?: Bearers<readonly { readonly clip: string; readonly share: number }[]>;
  /** Whether whoever they carry lies on the ground now. */
  readonly isLost?: boolean;
}

/** Something in the camp that people can't help looking at as they come by: where it is, and from how near they do, in metres. */
export interface Distraction extends GroundPoint {
  readonly from: number;
}

/** A kind of thing that may go wrong. A new one is one of these. */
export interface MishapKind {
  /** The moves that it takes of each of the two, besides those they carry with. */
  movesOf(bearer: Bearer): readonly string[];
  /** Where it happens on this way, no sooner than so far along it, clear of whatever stands there; null where there is no room for it, or nothing that would bring it about. */
  on(route: Route, from: number, inTheWay: readonly Obstacle[]): Mishap | null;
}
