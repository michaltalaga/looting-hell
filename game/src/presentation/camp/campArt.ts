import type { CampPlan } from "./campPlan";

/** A building as painted: its picture, cut out, and where its foot stands in it. */
export interface PaintedBuilding {
  readonly url: string;
  /** The picture's size in pixels. */
  readonly width: number;
  readonly height: number;
  /** The middle of the building's foot, as shares of the picture's width and height: it stands on its plot there. */
  readonly footX: number;
  readonly footY: number;
}

/** The camp's ground as painted, with the plan it was painted over. */
export interface PaintedGround {
  readonly url: string;
  readonly plan: CampPlan;
}

/**
 * What the content editor made for one warband's camp: its painted ground and buildings, and its
 * buildings as 3D models, each by the building's id. Anything not made yet is missing, and the camp
 * draws a stand-in for it.
 */
export interface CampArt {
  readonly ground: PaintedGround | null;
  readonly buildings: ReadonlyMap<string, PaintedBuilding>;
  readonly models: ReadonlyMap<string, string>;
}

export const NO_CAMP_ART: CampArt = { ground: null, buildings: new Map(), models: new Map() };

/** Where the camp finds the art made for a warband, by its type's id. */
export interface CampArts {
  artFor(warbandType: string): CampArt;
}
