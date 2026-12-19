import type { Steer } from "../../editor/grids.ts";
import type { Picture } from "./picture.ts";
import type { UiComponent } from "./uiComponents.ts";

/** What a warband's art gives every piece made in its style. */
export interface PieceStyle {
  /** The concept art's file on this machine, which AI takes the style from, or null for none. */
  readonly conceptArt: string | null;
  /** Words for the style: materials, motifs, shapes. */
  readonly styleWords: readonly string[];
  /** The theme's colours, as `#rrggbb`: every piece is recoloured to them. */
  readonly palette: readonly string[];
  /** The theme's seed, so a piece made again from the same theme comes out the same. */
  readonly seed: number;
}

/** The look every piece has: the one its other looks (under the pointer, pressed) are made from. */
export const NORMAL = "normal";

/** A piece part way through the steps that make it. */
export interface PieceWork {
  readonly component: UiComponent;
  readonly style: PieceStyle;
  /** What to change from its plain drawing, when it wasn't right: a note, and a variation for another try. */
  readonly steer: Steer;
  /** The piece's pictures so far, by look: its own (`normal`) and, once made, its other looks. */
  readonly pictures: ReadonlyMap<string, Picture>;
  /** The colour to write text in on the piece, once its colours are final; null before. */
  readonly ink: string | null;
}

/**
 * One step of making a piece, such as redrawing its guide in the theme's style or recolouring it.
 * The steps run in order, each from what the one before made, and each one's pictures are kept, so a
 * piece that comes out wrong shows which step to improve. A step is changed or added without
 * touching the others.
 */
export interface PieceStep {
  /** A short name, used in the names of the pictures it leaves, such as `redraw`. */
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
  if (!picture) throw new Error("The piece has no picture yet: the guide step comes first");
  return picture;
}

/** The work with every picture changed the same way. */
export function withEveryPicture(work: PieceWork, change: (picture: Picture) => Picture): PieceWork {
  return { ...work, pictures: new Map([...work.pictures].map(([look, picture]) => [look, change(picture)])) };
}
