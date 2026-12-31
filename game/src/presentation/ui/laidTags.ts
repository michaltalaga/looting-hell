import type { LaidAt, LaidPiece, Layer } from "./layer";
import type { Piece } from "./piece";
import type { Size } from "./wholeIn";

/** Something laid over a spot of a picture, such as the name of whoever stands there. */
export interface Tag {
  /** Whose or what it is: it stays the same piece for as long as there is one with this id. */
  readonly id: string;
  readonly at: LaidAt;
  /** All that the piece depends on, in words: it is made anew only as they change. */
  readonly shown: string;
  readonly piece: () => Piece;
}

/** Says where several things laid over a picture are, one after another in the order given, by where each belongs and how much room it takes. */
export type Arrange = (all: readonly { readonly at: LaidAt; readonly takes: Size }[]) => readonly LaidAt[];

/** Keeps tags over a picture, each by its id, while those there are come, move, change and go. */
export class LaidTags {
  private readonly layer: Pick<Layer, "lay">;
  private there: ReadonlyMap<string, { readonly laid: LaidPiece; readonly shown: string }> = new Map();

  constructor(layer: Pick<Layer, "lay">) {
    this.layer = layer;
  }

  /** Has these there from now on, and no others. `arrange`: where each of them is then, by how much room all of them take; where they are said to be unless told otherwise. */
  show(tags: readonly Tag[], arrange: Arrange = (all) => all.map(({ at }) => at)): void {
    const laid = tags.map((tag) => this.laidFor(tag));
    const now = new Map(tags.map(({ id, shown }, index) => [id, { laid: laid[index] as LaidPiece, shown }]));
    for (const [id, before] of this.there) if (!now.has(id)) before.laid.take();
    this.there = now;
    // How much room something takes is only asked where that counts.
    const places = arrange(tags.map(({ at }, index) => ({
      at,
      get takes() {
        return (laid[index] as LaidPiece).takes;
      },
    })));
    laid.forEach((piece, index) => piece.put(places[index] ?? null));
  }

  private laidFor({ id, shown, piece }: Tag): LaidPiece {
    const before = this.there.get(id);
    const laid = before?.laid ?? this.layer.lay(piece());
    if (before && before.shown !== shown) laid.show(piece());
    return laid;
  }
}
