import type { Steer } from "../../editor/grids.ts";
import type { Picture } from "./picture.ts";
import type { UiComponent } from "./uiComponents.ts";
import type { MaterialWords } from "./uiLook.ts";

/** What a piece is drawn from besides its component: the warband's words for it, and a seed, so a piece made again from the same words comes out the same. */
export interface PieceStyle extends MaterialWords {
  readonly seed: number;
}

/** The look every piece has: the one its other looks (under the pointer, pressed) are made from. */
export const NORMAL = "normal";

/** The colours of a piece, as `#rrggbb`: its own plain one, and those to write in on it, its text and what stands out in it, such as a sum of gold. */
export interface PieceColours {
  readonly paper: string | null;
  readonly ink: string;
  readonly accent: string;
}

/** A place in a picture, in its pixels. */
export interface Place {
  readonly x: number;
  readonly y: number;
}

/** A piece part way through the steps that make it. */
export interface PieceWork {
  readonly component: UiComponent;
  readonly style: PieceStyle;
  /** What to change from its plain drawing, when it wasn't right: a note, and a variation for another try. */
  readonly steer: Steer;
  /** The piece's pictures so far, by look: its own (`normal`) and, once made, its other looks. */
  readonly pictures: ReadonlyMap<string, Picture>;
  /** Read from the piece once it is cut out; null before. */
  readonly colours: PieceColours | null;
  /** The empty room left round the piece in its pictures, in pixels, such as for its shadow. */
  readonly margin: number;
  /** Where a piece that points at things does so, in its pictures; null for any other. */
  readonly tip: Place | null;
}

/**
 * One step of making a piece, such as drawing it or cutting it out. The steps run in order, each from
 * what the one before made, and each one's pictures are kept, so a piece that comes out wrong shows
 * which step to improve. A step is changed or added without touching the others.
 */
export interface PieceStep {
  /** A short name, used in the names of the pictures it leaves, such as `draw`. */
  readonly id: string;
  run(work: PieceWork, say: (line: string) => void): Promise<PieceWork>;
}

/** The work with its own look replaced. */
export function withNormal(work: PieceWork, picture: Picture): PieceWork {
  return { ...work, pictures: new Map([...work.pictures, [NORMAL, picture]]) };
}

/** The work's own look, which every step after the first has. */
export function normalOf(work: PieceWork): Picture {
  const picture = work.pictures.get(NORMAL);
  if (!picture) throw new Error("The piece has no picture yet: it is drawn first");
  return picture;
}

/** The work with every picture changed the same way. */
export function withEveryPicture(work: PieceWork, change: (picture: Picture) => Picture): PieceWork {
  return { ...work, pictures: new Map([...work.pictures].map(([look, picture]) => [look, change(picture)])) };
}
