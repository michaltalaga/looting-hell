/** A piece of a camp as painted and cut out (a building, the campfire, a thing lying about): its picture, and where its foot stands in it. */
export interface PaintedPiece {
  readonly url: string;
  /** The picture's size in pixels. */
  readonly width: number;
  readonly height: number;
  /** The middle of the piece's foot, as shares of the picture's width and height: it stands on its spot there. */
  readonly footX: number;
  readonly footY: number;
}

/** The camp's ground as painted: bare ground, which the fire, buildings and clutter are placed on wherever the camp's plan puts them. */
export interface PaintedGround {
  readonly url: string;
}

/**
 * What the content editor made for one warband's camp: its painted ground, campfire, buildings (by
 * the building's id) and clutter, and its buildings as 3D models. Anything not made yet is missing,
 * and the camp draws a stand-in for it, or nothing for clutter.
 */
export interface CampArt {
  readonly ground: PaintedGround | null;
  readonly fire: PaintedPiece | null;
  readonly buildings: ReadonlyMap<string, PaintedPiece>;
  /** The things lying about the camp, such as carts and barrels, which the camp scatters over its clutter spots. */
  readonly clutter: readonly PaintedPiece[];
  readonly models: ReadonlyMap<string, string>;
}

export const NO_CAMP_ART: CampArt = { ground: null, fire: null, buildings: new Map(), clutter: [], models: new Map() };

/** Where the camp finds the art made for a warband, by its type's id. */
export interface CampArts {
  artFor(warbandType: string): CampArt;
}
