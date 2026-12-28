import { describe, expect, it } from "vitest";
import type { Sight } from "../../../../src/presentation/battle/boardSight";
import { distanceFor, FIELD_OF_VIEW } from "../../../../src/presentation/battle/boardSight";
import { openingOnWhole } from "../../../../src/presentation/battle/tactics/openingView";
import { shownBoard } from "../../support/battleShown";

/** A picture's width over its height: a wide panel, a square one and an upright one. */
const ASPECTS = [16 / 9, 3 / 2, 1, 0.6];
const BOARDS = [shownBoard(), shownBoard({ width: 48, depth: 30 }), shownBoard({ width: 24, depth: 40 })];
/** The least share of the picture, across or up, that a board shown whole takes. */
const LEAST_FILLED = 0.8;

/** Where a spot on the ground falls in the picture, from -1 at its left and bottom to 1 at its right and top, seen by a camera that isn't turned. */
function inPicture({ aim, pitch, metresHigh }: Sight, x: number, z: number, aspect: number): { across: number; up: number } {
  const distance = distanceFor(metresHigh);
  const ahead = distance + (z - aim.z) * Math.cos(pitch);
  const halfHigh = ahead * Math.tan(FIELD_OF_VIEW / 2);
  return { across: (x - aim.x) / (halfHigh * aspect), up: ((z - aim.z) * Math.sin(pitch)) / halfHigh };
}

describe("a board opened whole", () => {
  it.each(ASPECTS)("lies inside a picture %f times as wide as high, and fills it one way", (aspect) => {
    for (const board of BOARDS) {
      const sight = openingOnWhole(() => aspect)(board);
      const corners = [0, board.width].flatMap((x) => [0, board.depth].map((z) => inPicture(sight, x, z, aspect)));
      const reach = Math.max(...corners.flatMap(({ across, up }) => [Math.abs(across), Math.abs(up)]));
      expect(reach).toBeLessThan(1);
      expect(reach).toBeGreaterThan(LEAST_FILLED);
    }
  });
});
