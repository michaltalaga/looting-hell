import type { Grain } from "../../board/sheetDrawing";
import type { MapPicture } from "../mapPicture";

/** Where what is folded up lies: from its free edge down to the fold it hangs by. */
export interface FoldLine {
  readonly top: number;
  readonly foot: number;
}

/** A fold is round, so what is folded ends a little over it, in the map's points. */
const ROUNDED = 10;

/** Where a map is folded, as large as it lies on the page: all in whole points of the look it is drawn in. */
export class FoldLines {
  /** So many of the look's points are one of the map's. */
  readonly scale: number;
  readonly wide: number;
  readonly high: number;
  readonly rounded: number;
  private readonly picture: MapPicture;
  private readonly folds: readonly FoldLine[];

  /** `across`: how wide the map is on the page, in its pixels. */
  constructor(picture: MapPicture, across: number, { size }: Grain) {
    this.picture = picture;
    this.wide = Math.round(across / size);
    this.scale = this.wide / picture.wide;
    this.high = this.points(picture.high);
    this.rounded = this.points(ROUNDED);
    this.folds = Object.values(picture.levels).flatMap(({ foot, fold }) => (fold ? [{ top: this.points(fold.top), foot: this.points(foot) }] : []));
  }

  /** A length of the map in points of the look. */
  points(length: number): number {
    return Math.round(length * this.scale);
  }

  /** The fold below so many levels; null where nothing is folded any more. */
  fold(at: number): FoldLine | null {
    return this.folds[at] ?? null;
  }

  /** How far down the sheet lies open with so many folds undone. */
  foot(at: number): number {
    return this.folds[at]?.foot ?? this.high;
  }

  /** How large a seal is, and how far over the free edge it lies. */
  get wax(): { readonly size: number; readonly over: number } {
    const { size, over } = this.picture.wax;
    return { size: this.points(size), over: this.points(over) };
  }
}
