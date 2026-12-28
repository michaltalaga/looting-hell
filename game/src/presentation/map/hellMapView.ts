import type { Emit } from "../../application/view/intent";
import type { MapScreenModel } from "../../application/view/mapScreenModel";
import type { Piece } from "../ui/piece";

/** The picture of a relic, by the loot's id, drawn as the rest of the game is now; `name` is what it is on the map. */
export type RelicSlot = (name: string, lootId: string) => Piece;

/** The map of hell, spread out over the camp: how a band pictures hell, and picks where to go in it. A band that knows hell another way, from a city's plan or a voyage, gets a provider of its own. */
export interface HellMapView {
  readonly isOpen: boolean;
  /** The map, for the camp's screen to lay over all else; null while it is put away. */
  readonly piece: Piece | null;
  /** Spreads it out, or shows the one that is as it is now, with whatever the player was looking at there: where a level more is open since, it unrolls that far. */
  spread(model: MapScreenModel, emit: Emit, relicSlot: RelicSlot): void;
  /** Leaves it for the camp, as its own button does. */
  goBack(): void;
  close(): void;
}
