import type { LaidAt, LaidPiece, Layer } from "../ui/layer";
import type { Piece } from "../ui/piece";

/** Something laid over a spot of the board, such as the name of whoever stands there. */
export interface Tag {
  /** Whose or what it is: it stays the same piece for as long as there is one with this id. */
  readonly id: string;
  readonly at: LaidAt;
  /** All that the piece depends on, in words: it is made anew only as they change. */
  readonly shown: string;
  readonly piece: () => Piece;
}

/** Keeps tags over the board, each by its id, while those there are come, move, change and go. */
export class LaidTags {
  private readonly layer: Pick<Layer, "lay">;
  private there: ReadonlyMap<string, { readonly laid: LaidPiece; readonly shown: string }> = new Map();

  constructor(layer: Pick<Layer, "lay">) {
    this.layer = layer;
  }

  /** Has these there from now on, and no others. */
  show(tags: readonly Tag[]): void {
    const now = new Map(tags.map((tag) => [tag.id, { laid: this.laidFor(tag), shown: tag.shown }]));
    for (const [id, { laid }] of this.there) if (!now.has(id)) laid.take();
    this.there = now;
  }

  private laidFor({ id, at, shown, piece }: Tag): LaidPiece {
    const before = this.there.get(id);
    const laid = before?.laid ?? this.layer.lay(piece());
    if (before && before.shown !== shown) laid.show(piece());
    laid.put(at);
    return laid;
  }
}
