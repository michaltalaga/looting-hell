import { NOBODY_YET } from "./arrangeBand";
import type { Arrangement } from "./arrangeBand";
import type { BuildingWorks } from "./buildingWorks";

/** A spot on the road: how far along it and how far aside of it, in metres. */
export interface RoadSpot {
  readonly along: number;
  readonly aside: number;
  /** Where the viewer looks from there, when it isn't straight up the road. */
  readonly gaze?: Gaze;
}

/** How far to the right of straight up the road somebody looks, and how much further down than usual, in radians. */
export interface Gaze {
  readonly turn: number;
  readonly down: number;
}

/** Where everybody in the camp is, which a camp drawn anew, as in another style, begins with. */
export class Whereabouts {
  /** Where on the road the player went last, or null while they stand where they came in. */
  spot: RoadSpot | null = null;
  /** Where each of the band was seen last. */
  band: Arrangement = NOBODY_YET;
  /** What each building looked like when the player saw it last. */
  readonly buildings: Map<string, BuildingWorks>;

  constructor(buildings: ReadonlyMap<string, BuildingWorks> = new Map()) {
    this.buildings = new Map(buildings);
  }
}
