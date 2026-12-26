import { NOBODY_YET } from "./arrangeBand";
import type { BandArrangement } from "./arrangeBand";
import type { BuildingWorks } from "./buildingWorks";
import type { CampView } from "./campView";

/** Where everybody in the camp is, which a camp drawn anew, as in another style, begins with. */
export class Whereabouts {
  /** What the player went to look at last, and from where, or null while they stand where they came in. */
  view: CampView | null = null;
  /** Where each of the band was seen last. */
  band: BandArrangement = NOBODY_YET;
  /** What each building looked like when the player saw it last. */
  readonly buildings: Map<string, BuildingWorks>;

  constructor(buildings: ReadonlyMap<string, BuildingWorks> = new Map()) {
    this.buildings = new Map(buildings);
  }
}
