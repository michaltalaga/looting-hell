import { NOBODY_YET } from "./arrangeBand";
import type { BandArrangement } from "./arrangeBand";
import type { BuildingWorks } from "./buildingWorks";
import type { CampView } from "./campView";
import { Hoard } from "./hoard";
import type { HoardMemory } from "./hoard";
import type { SeenBandMemory } from "./seenBand";

/** Where the viewer was taken, from where, and which building they are to stay by as the player has picked it, if any. */
export interface Taken {
  readonly from: CampView;
  readonly to: CampView;
  readonly visits: string | null;
}

/** Where everybody in the camp is, which a camp drawn anew, as in another style, begins with. */
export class Whereabouts {
  /** What the player went to look at last, and from where, or null while they stand where they came in. */
  view: CampView | null = null;
  /** Where the viewer was taken last, to see something from near, and where they go back to from there unless they went elsewhere by hand; null while they are where they went themselves. */
  taken: Taken | null = null;
  /** Where each of the band was seen last. */
  band: BandArrangement = NOBODY_YET;
  /** Which place of their round each of those is at who go from one to another, by their ids: 0 is where they begin. */
  readonly rounds = new Map<string, number>();
  /** What each building looked like when the player saw it last. */
  readonly buildings: Map<string, BuildingWorks>;
  /** How the band was when the player saw it last. */
  readonly seen: SeenBandMemory;
  /** What this visit leaves to chance, such as which piece of iron lies on an anvil: a number from 0 to 1. */
  readonly chance: number;

  /** What the camp's stray has brought, and what he is after on this visit. */
  readonly hoard: Hoard;
  /** What of that is known from one visit to the next. */
  readonly stray: HoardMemory;
  /** In which of its places on the road the camp stood last; it doesn't say before it has been shown. */
  private site?: number | null;

  /** `before`: what the player saw of the camp before they left it for a battle. */
  constructor(before?: Partial<Pick<Whereabouts, "buildings" | "seen" | "stray">>, chance = 0) {
    this.chance = chance;
    this.stray = before?.stray ?? { brought: null };
    this.hoard = new Hoard(this.stray, chance);
    this.buildings = new Map(before?.buildings);
    this.seen = before?.seen ?? { band: null };
  }

  /** The camp is in this of its places, or has only one. Once it has moved on the player comes in anew, as whatever they went to look at is elsewhere now. */
  standsIn(site: number | null): void {
    if (this.site !== undefined && this.site !== site) [this.view, this.taken] = [null, null];
    this.site = site;
  }
}
