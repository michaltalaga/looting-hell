import type { MapScreenModel } from "../../../application/view/mapScreenModel";
import type { Emit } from "../elements";

/** What a map of hell shows: whoever spreads it out again passes that on, so that it goes on from there. */
export interface MapShown {
  /** What the player looks at on it, by the id of the district or the level. */
  readonly lookedAt: string | null;
  /** The deepest level on it, by its id. */
  readonly deepest: string | null;
}

/** The map of hell, spread out to be looked at. */
export interface SpreadMap {
  readonly element: HTMLElement;
  shown(): MapShown;
}

/** A place for the picture of a relic, by the loot's id, drawn as the rest of the game is now. */
export type RelicSlot = (className: string, lootId: string) => HTMLElement;

/** How a map is spread out. */
export interface Spreading {
  /** What it showed until now; null for one that has just been taken out. */
  readonly before: MapShown | null;
  readonly relicSlot: RelicSlot;
}

/** How a band pictures hell, and picks where to go in it. A band that knows hell another way, from a city's plan or a voyage, gets a provider of its own. */
export interface HellMapView {
  spread(model: MapScreenModel, emit: Emit, spreading: Spreading): SpreadMap;
}
