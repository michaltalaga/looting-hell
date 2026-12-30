import type { Footprint } from "../../../domain/battle/footprint";
import type { Area, Point } from "../../../domain/battle/point";
import type { HouseStoreys } from "../../../domain/battle/storeys";
import type { FirstSight, HouseLook, Mood, Soil } from "../../../domain/model/scenery";

/** A prop standing on a board. */
export interface PieceShown {
  readonly propId: string;
  /** The centre of its footprint. */
  readonly at: Point;
  /** Which way it is turned, in degrees clockwise seen from above: 0 faces +Z. */
  readonly turn: number;
}

/** A patch of ground of another kind, such as a road. */
export interface PatchShown {
  readonly kind: string;
  readonly area: Area;
}

/** The room that a piece of scenery takes up, or one part of a house: what falls or flies there comes up against it. */
export interface BulkShown {
  /** All the ground under it, a tree's crown too. */
  readonly footprint: Footprint;
  /** The ground it stands on, or null where fighters walk through it, as through grass. */
  readonly footing: Footprint | null;
  readonly height: number;
  /** Which part of a house's walls it is, where it is one: its front is the outer side. */
  readonly wall?: { readonly kind: "wall" | "window" | "door" };
}

/** A door of a house: its name, and the ground in its doorway. */
export interface DoorShown {
  readonly id: string;
  readonly ground: Footprint;
}

/** A house fighters go into, as it stands on a board. */
export interface HouseShown {
  readonly look: HouseLook;
  readonly piece: PieceShown;
  /** The floors of its storeys, the one on the ground first. */
  readonly floors: readonly Footprint[];
  /** The ground inside it. */
  readonly floor: Footprint;
  readonly doors: readonly DoorShown[];
}

/** A battlefield as it is drawn: its ground, and all that stands on it. It stays the very same one for as long as the battle is on that board. */
export interface BoardPicture extends HouseStoreys {
  /** The kind of battlefield it is. */
  readonly terrainId: string;
  readonly width: number;
  readonly depth: number;
  readonly soil: Soil;
  readonly mood: Mood;
  /** Where it is first looked at from; none: whole, from its side. */
  readonly firstSight?: FirstSight;
  readonly surfaces: readonly PatchShown[];
  readonly pieces: readonly PieceShown[];
  /** The room that these take up. */
  readonly obstacles: readonly BulkShown[];
  readonly houses: readonly HouseShown[];
  /** Where the player's band comes in. */
  readonly comeInAt: Area | null;
}

/** The cells a board is cut into, for whatever draws them. */
export interface BoardCells {
  /** Whether they are so small that nobody is to notice them: what is shown of it is ground, not cells. */
  readonly isSeamless: boolean;
  /** The centre of every cell a fighter may stand on. */
  readonly cells: readonly Point[];
  /** The centre of the cell holding this spot, or null off the grid: the very same point each time. */
  cellAt(at: Point): Point | null;
  /** The corners of the cell holding this spot, round its edge. */
  outline(cell: Point): readonly Point[];
}
