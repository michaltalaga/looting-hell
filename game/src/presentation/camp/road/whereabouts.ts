import { NOBODY_YET } from "./arrangeBand";
import type { Arrangement } from "./arrangeBand";

/** A spot on the road: how far along it and how far aside of it, in metres. */
export interface RoadSpot {
  readonly along: number;
  readonly aside: number;
}

/** Where everybody in the camp is, which a camp drawn anew, as in another style, begins with. */
export class Whereabouts {
  /** Where on the road the player went last, or null while they stand where they came in. */
  spot: RoadSpot | null = null;
  /** Where each of the band was seen last. */
  band: Arrangement = NOBODY_YET;
}
