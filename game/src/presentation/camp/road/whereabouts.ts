import { NOBODY_YET } from "./arrangeBand";
import type { BandArrangement } from "./arrangeBand";
import type { BuildingWorks } from "./buildingWorks";
import type { CampView } from "./campView";

/** Who of a band is dead, and who is hurt, by their ids. */
export interface Fallen {
  readonly dead: ReadonlySet<string>;
  readonly hurt: ReadonlySet<string>;
}

/** What the player saw of the band the last time they looked at the camp. */
export interface SeenBand {
  readonly fallen: Fallen;
  /** How many battles it had fought. */
  readonly battles: number;
}

/** Where everybody in the camp is, which a camp drawn anew, as in another style, begins with. */
export class Whereabouts {
  /** What the player went to look at last, and from where, or null while they stand where they came in. */
  view: CampView | null = null;
  /** Where each of the band was seen last. */
  band: BandArrangement = NOBODY_YET;
  /** Which place of their round each of those is at who go from one to another, by their ids: 0 is where they begin. */
  readonly rounds = new Map<string, number>();
  /** What each building looked like when the player saw it last. */
  readonly buildings: Map<string, BuildingWorks>;
  /** How the band was when the player saw it last; null for one who has yet to see it. */
  seen: SeenBand | null;
  /** What this visit leaves to chance, such as which piece of iron lies on an anvil: a number from 0 to 1. */
  readonly chance: number;

  /** `before`: what the player saw of the camp before they left it for a battle. */
  constructor(before?: Pick<Whereabouts, "buildings" | "seen">, chance = 0) {
    this.chance = chance;
    this.buildings = new Map(before?.buildings);
    this.seen = before?.seen ?? null;
  }
}
