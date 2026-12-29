import type { Emit } from "../../../application/view/intent";
import type { MapScreenModel } from "../../../application/view/mapScreenModel";
import type { RelicSlot } from "../../map/hellMapView";

/** What a map of hell shows: whoever spreads it out again passes that on, so that it goes on from there. */
export interface MapShown {
  /** What the player looks at on it, by the id of the district or the level. */
  readonly lookedAt: string | null;
  /** The deepest level on it, by its id. */
  readonly deepest: string | null;
  /** How far the player has moved it up or down, in the page's pixels. */
  readonly moved: number;
}

/** The map of hell, spread out on the page to be looked at. */
export interface SpreadMap {
  readonly element: HTMLElement;
  /** Kept once all of it can be seen where it lies on the page: until then parts of it are empty. */
  readonly isWhole: Promise<void>;
  /** Has whatever moves on it begin, as it is before the player now. */
  begin(): void;
  /** Tells of this on it, a district or a level by its id, if there is one of that name. */
  lookAt(id: string | null): void;
  shown(): MapShown;
  /** What it does before the player's eyes as one that shows this is to take its place, over all that is in `place`; kept once that may be there. */
  giveWay(next: MapShown, place: HTMLElement): Promise<void>;
}

/** How a map is spread out. */
export interface Spreading {
  /** What it showed until now; null for one that has just been taken out. */
  readonly before: MapShown | null;
  readonly relicSlot: RelicSlot;
}

/** Lays out a map anew, as the game is now. */
export interface MapSpreader {
  spread(model: MapScreenModel, emit: Emit, spreading: Spreading): SpreadMap;
}
