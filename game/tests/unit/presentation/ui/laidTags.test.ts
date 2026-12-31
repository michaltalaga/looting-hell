import { beforeEach, describe, expect, it, vi } from "vitest";
import { LaidTags } from "../../../../src/presentation/ui/laidTags";
import type { LaidAt, LaidPiece } from "../../../../src/presentation/ui/layer";
import type { Piece } from "../../../../src/presentation/ui/piece";
import { box } from "../../../../src/presentation/ui/pieces";

/** What lies over a picture that nobody sees: each piece, where it is, and whether it was taken away. */
class Laid implements LaidPiece {
  readonly takes = { width: 10, height: 4 };
  piece: Piece;
  at: LaidAt | null = null;
  isTaken = false;

  constructor(piece: Piece) {
    this.piece = piece;
  }

  show(piece: Piece): void {
    this.piece = piece;
  }

  put(at: LaidAt | null): void {
    this.at = at;
  }

  take(): void {
    this.isTaken = true;
  }
}

let laid: Laid[];
let tags: LaidTags;
const at = (x: number): LaidAt => ({ spot: { x, y: 0 }, order: 0 });
const tagOf = (id: string, x: number, shown = "") => ({ id, at: at(x), shown, piece: vi.fn(() => box({ name: `${id} ${shown}` })) });

beforeEach(() => {
  laid = [];
  tags = new LaidTags({
    lay: (piece) => {
      const each = new Laid(piece);
      laid.push(each);
      return each;
    },
  });
});

describe("tags over a picture", () => {
  it("move with what they are over and stay the same piece, which is made anew only as what it shows changes", () => {
    tags.show([tagOf("a", 1)]);
    const moved = tagOf("a", 2);
    tags.show([moved]);
    expect(laid.map((each) => each.at)).toEqual([at(2)]);
    expect(moved.piece).not.toHaveBeenCalled();
    tags.show([tagOf("a", 2, "hurt")]);
    expect(laid).toHaveLength(1);
    expect(laid[0]?.piece).toEqual(box({ name: "a hurt" }));
  });

  it("are taken away with what they are over, while the others stay", () => {
    tags.show([tagOf("a", 1), tagOf("b", 2)]);
    tags.show([tagOf("b", 2)]);
    expect(laid.map((each) => each.isTaken)).toEqual([true, false]);
    tags.show([tagOf("a", 1), tagOf("b", 2)]);
    expect(laid).toHaveLength(3);
  });

  it("may be put elsewhere by how much room all of them take, in the order they are given", () => {
    tags.show([tagOf("a", 1), tagOf("b", 2)], (all) => all.map(({ at: { spot, order }, takes }, index) => ({ spot: { x: spot.x + index * takes.width, y: 0 }, order })));
    expect(laid.map((each) => each.at)).toEqual([at(1), at(12)]);
  });
});
