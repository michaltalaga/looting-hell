import { boardShown } from "../../../src/application/battle/tactics/picture/boardShown";
import type { Board } from "../../../src/domain/battle/board";
import { floorsOf, obstaclesOf, stairsOf } from "../../../src/domain/battle/board";
import { doorsOf } from "../../../src/domain/battle/doors";
import type { Point } from "../../../src/domain/battle/point";
import { atHeight } from "../../../src/domain/battle/point";
import { floorHeight } from "../../../src/domain/battle/storeys";
import type { HouseStairs, PropDefinition, WallKind, WallPart } from "../../../src/domain/model/battlefield";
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

/** Its other two walls, whole. */
const SIDES = [1, -1].map((side): WallPart => ({ kind: "wall", width: 2 * HALF + THICK, depth: THICK, right: 0, front: side * 2.5 * ALONG, turn: 0 }));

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
        ...SIDES,
      ],
    },
  },
);

/** Stairs in the middle of the row of hexes along one of its whole walls. */
const stairs = (from: number, side: 1 | -1): HouseStairs => ({ from, width: 0.9, depth: 2 * ACROSS, right: 0, front: side * 2 * ALONG, turn: -90 });

/** The same with an upper floor, windows at either end, and a cellar with none. The stairs up go along its north wall, those out of the cellar along its south one, both to the west. */
export const TALL_HOUSE: PropDefinition = {
  ...HOUSE,
  id: "tall-house",
  house: {
    ...HOUSE.house!,
    storeys: [
      { level: 1, prop: "house-upper", walls: [...end(1, ["window", "window", "window"]), ...end(-1, ["window", "window", "window"]), ...SIDES] },
      { level: -1, prop: "house-cellar", walls: [...end(1, ["wall", "wall", "wall"]), ...end(-1, ["wall", "wall", "wall"]), ...SIDES] },
    ],
    stairs: [stairs(0, 1), stairs(-1, -1)],
  },
};

/** That house with what is drawn of it apart: its top, over all of it, and the leaf of a door. */
export const HOUSE_PROPS: readonly PropDefinition[] = [HOUSE, propOf("house-top", { width: 2 * HALF + 1, depth: 5 * ALONG + 1, height: 5 }, NO_BAR), propOf("house-door", { width: DOORWAY, depth: 0.1, height: 2 }, NO_BAR)];

/** The taller one with what is drawn of it apart, its other storeys too. */
export const TALL_HOUSE_PROPS: readonly PropDefinition[] = [TALL_HOUSE, ...HOUSE_PROPS.slice(1), propOf("house-upper", { ...HOUSE.size, height: 6 }, NO_BAR), propOf("house-cellar", { ...HOUSE.size, height: 1 }, NO_BAR)];

/** A board with that house in its middle, or another of its size, its rows of hexes along the board's, also as it is drawn; and where things are in it. */
export function housed(more: Partial<Board> = {}, prop = HOUSE) {
  const size = { width: 30, depth: 24, ...more };
  const lattice = new HexLattice(size);
  const cell = lattice.centreOf(lattice.axialAt({ x: size.width / 2, z: size.depth / 2 }));
  // Its middle is a side that two hexes share.
  const middle: Point = { x: cell.x + ACROSS / 2, z: cell.z };
  const place = { at: middle, turn: 0 };
  const board = boardOf({ ...size, pieces: [{ propId: prop.id, ...place }], obstacles: obstaclesOf(prop, middle, 0, 0), floors: floorsOf(prop.house!, place), stairs: stairsOf(prop.house!, place), ...more });
  /** The middle of a hex, counted from the house's middle: so many and a half across, so many rows along, on one of its storeys. */
  const at = (across: number, rows: number, level = 0): Point => atHeight({ x: middle.x + across * ACROSS, z: middle.z + rows * ALONG }, floorHeight(level));
  const [west, east] = doorsOf(board).toSorted((one, other) => one.ground.at.x - other.ground.at.x).map(({ id }) => id) as [string, string];
  return { board, shown: boardShown(board, [prop]), middle, at, doors: { west, east } };
}
