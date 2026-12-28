import type { MapScreenModel } from "../../../application/view/mapScreenModel";
import type { Emit } from "../elements";

/** The map of hell, spread out to be looked at. */
export interface SpreadMap {
  readonly element: HTMLElement;
  /** What the player looks at on it, by the id of the district or the level: whoever spreads it out again passes that on. */
  lookedAt(): string | null;
}

/** How a band pictures hell, and picks where to go in it. A band that knows hell another way, from a city's plan or a voyage, gets a provider of its own. */
export interface HellMapView {
  /** `lookedAt`: what the player looks at from the first, where that isn't the whole map. */
  spread(model: MapScreenModel, emit: Emit, lookedAt: string | null): SpreadMap;
}
