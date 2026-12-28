import type { NamedChoice } from "../view/offeredOptions";

/** How fighters get about in a battle: anywhere, on ground that shows no cells, or from hex to hex. */
export type MovementId = "free" | "hexes";

/** One of these to choose. */
export interface MovementChoice extends NamedChoice {
  readonly id: MovementId;
}
