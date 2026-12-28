import type { MapScreenModel } from "../../../application/view/mapScreenModel";
import type { Emit } from "../elements";

/** The map of hell, spread out to be looked at. */
export interface SpreadMap {
  readonly element: HTMLElement;
  /** What the player looks at on it, by the id of the district or the level: whoever spreads it out again passes that on. */
  lookedAt(): string | null;
}

/** A place for the picture of a relic, by the loot's id, drawn as the rest of the game is now. */
export type RelicSlot = (className: string, lootId: string) => HTMLElement;

/** How a map is spread out. */
export interface Spreading {
  /** What the player looks at from the first; null for the whole map. */
  readonly lookedAt: string | null;
  readonly relicSlot: RelicSlot;
}

/** How a band pictures hell, and picks where to go in it. A band that knows hell another way, from a city's plan or a voyage, gets a provider of its own. */
export interface HellMapView {
  spread(model: MapScreenModel, emit: Emit, spreading: Spreading): SpreadMap;
}
