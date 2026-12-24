/** A spot on the road: how far along it and how far aside of it, in metres. */
export interface RoadSpot {
  readonly along: number;
  readonly aside: number;
}

/** Where on the road the player went last, or null while they stand where they came in: a camp drawn anew, as in another style, is seen from there. */
export class Whereabouts {
  spot: RoadSpot | null = null;
}
