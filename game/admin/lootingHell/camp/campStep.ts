import type { CampLayout } from "../../../src/presentation/camp/campPlan.ts";
import type { Steer } from "../../editor/grids.ts";
import type { Picture } from "../uiKit/picture.ts";

/**
 * A piece of a warband's camp the editor makes: its bare ground, painted over the camp's layout, or
 * a piece that stands on it, painted alone and cut out: its campfire, one of its buildings, or a
 * thing of its clutter (a cart, barrels).
 */
export type CampPiece =
  | { readonly kind: "ground"; readonly layout: CampLayout }
  | { readonly kind: "fire" }
  | { readonly kind: "building"; readonly id: string; readonly name: string; readonly kindName: string }
  | { readonly kind: "clutter"; readonly id: string; readonly name: string };

/** A short name for the piece, the same for every try: its id, or its kind for the ground and the fire. */
export function pieceName(piece: CampPiece): string {
  return piece.kind === "ground" || piece.kind === "fire" ? piece.kind : piece.id;
}

/** The warband a camp is made for, in its own words. */
export interface CampOwner {
  readonly name: string;
  readonly tagline: string;
  /** What its camp looks like, for drawing it. */
  readonly look: string;
}

/** What a warband's art style gives every piece of its camp. */
export interface CampStyle {
  /** The concept art's file on this machine, which AI takes the style from, or null for none. */
  readonly conceptArt: string | null;
  readonly styleWords: readonly string[];
  /** The style's seed, so a piece made again from the same style comes out the same. */
  readonly seed: number;
}

/** A piece of a camp part way through the steps that make it. */
export interface CampWork {
  readonly piece: CampPiece;
  readonly owner: CampOwner;
  readonly style: CampStyle;
  /** What to change from its plain painting, when it wasn't right: a note, and a variation for another try. */
  readonly steer: Steer;
  /** The piece's picture so far, or null before the first step. */
  readonly picture: Picture | null;
  /** Where a cut-out piece's foot stands in its picture, as shares of its width and height, once it is cut out. */
  readonly foot: { readonly x: number; readonly y: number } | null;
  /** The 3D model made of it, as a file on this machine, or null. */
  readonly model: string | null;
}

/**
 * One step of making a piece of a camp, such as painting it or cutting it out of its ground. The steps
 * run in order, each from what the one before made, and each one's picture is kept, so a piece that
 * comes out wrong shows which step to improve. A step is changed or added without touching the others.
 */
export interface CampStep {
  /** A short name, used in the name of the picture it leaves, such as `paint`. */
  readonly id: string;
  /** Makes the next stage of the piece; files it leaves for the steps after it go in the scratch folder, emptied once the piece is made. */
  run(work: CampWork, say: (line: string) => void, scratch: string): Promise<CampWork>;
}

/** The work's picture, which every step after the first has. */
export function pictureOf(work: CampWork): Picture {
  if (!work.picture) throw new Error("The piece has no picture yet: its guide comes first");
  return work.picture;
}

/** Steps between the seeds of one piece's tries, so each try paints anew. */
const SEED_PER_VARIATION = 7919;
const SEED_RANGE = 2147483647;

/** A seed of the style's own for each piece and try: the same style, piece and try paint the same picture again. */
export function pieceSeed(work: CampWork): number {
  let seed = (work.style.seed + work.steer.variation * SEED_PER_VARIATION) % SEED_RANGE;
  for (const letter of pieceName(work.piece)) seed = (seed * 31 + letter.charCodeAt(0)) % SEED_RANGE;
  return seed;
}
