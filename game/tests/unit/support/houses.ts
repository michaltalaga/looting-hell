import type { Board } from "../../../src/domain/battle/board";
import { floorOf, obstaclesOf } from "../../../src/domain/battle/board";
import { doorsOf } from "../../../src/domain/battle/doors";
import type { Point } from "../../../src/domain/battle/point";
import type { PropDefinition, WallKind, WallPart } from "../../../src/domain/model/battlefield";
import { HEX_SIZE, HexLattice } from "../../../src/rules/battle/hexLattice";
import { boardOf, propOf } from "./battleFixtures";

/** How far apart hexes are across a board and from row to row, in metres. */
export const ACROSS = Math.sqrt(3) * HEX_SIZE;
export const ALONG = 1.5 * HEX_SIZE;
const THICK = 0.2;
const DOORWAY = 0.9;
/** Half as long as the house's inside is: three hexes to either side of its middle, where a side of two hexes is. */
const HALF = 3 * ACROSS;

const NO_BAR: Partial<PropDefinition> = { cover: "none", blocksMovement: false };

/** One end of the house, as seen from its front: three openings, two rows apart, with wall between them. Its outer side looks away from the middle. */
function end(side: 1 | -1, openings: readonly [WallKind, WallKind, WallKind]): readonly WallPart[] {
  const on = { right: side * HALF, depth: THICK, turn: side * -90 };
  const between = 2 * ALONG - DOORWAY;
  const corner = ALONG / 2 - DOORWAY / 2;
  return [
    ...openings.map((kind, index): WallPart => ({ kind, ...on, width: DOORWAY, front: (index - 1) * 2 * ALONG })),
    ...[-1, 1].flatMap((way): WallPart[] => [
      { kind: "wall", ...on, width: between, front: way * ALONG },
      { kind: "wall", ...on, width: corner, front: way * (2.5 * ALONG - corner / 2) },
    ]),
  ];
}

/** A house five rows of hexes deep, with a door in the middle of each end, between two windows; its other two walls are whole. */
export const HOUSE: PropDefinition = propOf(
  "house",
  { width: 2 * HALF + THICK, depth: 5 * ALONG + THICK, height: 4 },
  {
    kind: "building",
    cover: "heavy",
    house: {
      top: "house-top",
      door: "house-door",
      walls: [
        ...end(1, ["window", "door", "window"]),
        ...end(-1, ["window", "door", "window"]),
        ...[1, -1].map((side): WallPart => ({ kind: "wall", width: 2 * HALF + THICK, depth: THICK, right: 0, front: side * 2.5 * ALONG, turn: 0 })),
      ],
    },
  },
);

/** That house with what is drawn of it apart: its top, over all of it, and the leaf of a door. */
export const HOUSE_PROPS: readonly PropDefinition[] = [HOUSE, propOf("house-top", { width: 2 * HALF + 1, depth: 5 * ALONG + 1, height: 5 }, NO_BAR), propOf("house-door", { width: DOORWAY, depth: 0.1, height: 2 }, NO_BAR)];

/** A board with that house in its middle, its rows of hexes along the board's; and where things are in it. */
export function housed(more: Partial<Board> = {}) {
  const size = { width: 30, depth: 24, ...more };
  const lattice = new HexLattice(size);
  const cell = lattice.centreOf(lattice.axialAt({ x: size.width / 2, z: size.depth / 2 }));
  // Its middle is a side that two hexes share.
  const middle: Point = { x: cell.x + ACROSS / 2, z: cell.z };
  const board = boardOf({ ...size, pieces: [{ propId: HOUSE.id, at: middle, turn: 0 }], obstacles: obstaclesOf(HOUSE, middle, 0, 0), floors: [floorOf(HOUSE.house!, { at: middle, turn: 0 })], ...more });
  /** The middle of a hex, counted from the house's middle: so many and a half across, so many rows along. */
  const at = (across: number, rows: number): Point => ({ x: middle.x + across * ACROSS, z: middle.z + rows * ALONG });
  const [west, east] = doorsOf(board).toSorted((one, other) => one.ground.at.x - other.ground.at.x).map(({ id }) => id) as [string, string];
  return { board, middle, at, doors: { west, east } };
}
