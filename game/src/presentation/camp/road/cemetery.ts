import { fraction, fractionOf } from "../../battle/fraction";
import type { GroundPoint, Standing } from "./ground";

/** The cemetery as it stands with so many dead in it: a grave for each, and the ground fenced in for them. */
export interface Cemetery {
  /** A place for each of the dead, in the order they died. */
  readonly graves: readonly Standing[];
  /** The grave already dug for the next; null once every place is taken. */
  readonly open: Standing | null;
  /** Every length of the fence, by its middle. */
  readonly fence: readonly Standing[];
  /** The middle of the part fenced in last, where the newest graves are. */
  readonly newest: GroundPoint;
}

/** What may stand at the head of a grave, by the name of its kind. */
export const MARKERS = ["cross", "stake", "board", "stone", "tomb"] as const;
export type Marker = (typeof MARKERS)[number];

/** What is known of somebody who died, as far as their grave tells it. */
export interface Buried {
  readonly id: string;
  /** Whether they led the band. */
  readonly led: boolean;
  /** How many times they had risen a level. */
  readonly advances: number;
}

/** Who had risen this many levels gets a stone, and who had risen fewer, but had, a carved board. */
const STONE_FROM = 3;

/** One length of the fence, in metres: the cemetery is measured in these. */
const LENGTH = 2.4;
/** The dead lie in yards side by side, each so many lengths of fence wide and deep; the first starts here, and each next one lies to its left. As many as fit before the valley's side. */
const YARD = { right: -19.6, front: -7.2, wide: 4, deep: 5, most: 4 } as const;
/** A yard's graves: how many side by side and how many rows, and how far apart their middles are, in metres. What is left between two yards is a path. */
const ROWS = { columns: 6, rows: 5, across: 1.4, along: 2.35 } as const;
/** A yard's rows in the order they are filled, 0 the nearest to the viewer: that one last, as the fence stands before it, so the first to die would lie half hidden. */
const ROWS_FILLED = [1, 2, 3, 4, 0] as const;
/** How far behind the middle of its room a grave lies, in metres: what marks it is thinner than the earth before it is long. */
const SET_BACK = 0.09;
/** Nobody lies this near the gate's middle, in metres, where one walks in. */
const GATEWAY = 2.2;
/** No two graves are dug quite alike: each is off its place by up to this much, in metres and degrees. */
const UNEVEN = { off: 0.09, turn: 5 } as const;
/** Once every place is taken, the dead share: whoever comes next lies this far beside whoever lies there, in metres. */
const SHARED = 0.34;

const yardWide = YARD.wide * LENGTH;
const yardDeep = YARD.deep * LENGTH;

/** The length of the fence that the gate stands in the place of, counted from the viewer along the side towards the camp, where it hides no grave. */
const GATE_AT = 1;
/** The gate faces the camp, turned a little to the viewer. */
export const CEMETERY_GATE: Standing = { x: YARD.right, z: YARD.front + (GATE_AT + 0.5) * LENGTH, turn: 78 };

/** The places in the order they are filled: yard by yard from the gate on, and in a yard row by row away from the viewer. */
const PLACES: readonly GroundPoint[] = Array.from({ length: YARD.most }, (_, yard) => Array.from({ length: ROWS.rows * ROWS.columns }, (__, place) => placeIn(yard, place % ROWS.columns, ROWS_FILLED[Math.floor(place / ROWS.columns)] ?? 0)).filter((at) => Math.hypot(at.x - CEMETERY_GATE.x, at.z - CEMETERY_GATE.z) > GATEWAY)).flat();

/** How far to the left the cemetery may ever come, in metres: the valley is as wide. */
export const CEMETERY_END = YARD.right - YARD.most * yardWide;

/** Lays the cemetery out for so many dead. Nobody who lies there is ever moved, however many come after them. */
export function layCemetery(dead: number): Cemetery {
  const next = PLACES[dead];
  const yards = next ? yardOf(next) + 1 : YARD.most;
  return {
    graves: Array.from({ length: dead }, (_, index) => graveOf(index)),
    open: next ? { ...next, turn: 0 } : null,
    fence: fenceRound(yards),
    newest: { x: YARD.right - (yards - 0.5) * yardWide, z: YARD.front + yardDeep / 2 },
  };
}

/** Where the one who died as the `index`th lies, counted from 0. */
export function graveOf(index: number): Standing {
  const place = PLACES[index % PLACES.length] as GroundPoint;
  const shared = Math.floor(index / PLACES.length);
  const uneven = (salt: number) => 2 * fraction(index * 3 + salt) - 1;
  return {
    x: place.x + UNEVEN.off * uneven(0) + (shared % 2 === 0 ? 0 : SHARED),
    z: place.z + UNEVEN.off * uneven(1),
    turn: UNEVEN.turn * uneven(2),
  };
}

/** What the band puts on somebody's grave: the more they had come to be, the more it is. */
export function markerOf({ id, led, advances }: Buried): Marker {
  if (led) return "tomb";
  if (advances >= STONE_FROM) return "stone";
  if (advances > 0) return "board";
  return fractionOf(id) < 0.5 ? "cross" : "stake";
}

function yardOf({ x }: GroundPoint): number {
  return Math.floor((YARD.right - x) / yardWide);
}

function placeIn(yard: number, column: number, row: number): GroundPoint {
  const across = (yardWide - (ROWS.columns - 1) * ROWS.across) / 2 + column * ROWS.across;
  const along = (yardDeep - (ROWS.rows - 1) * ROWS.along) / 2 + row * ROWS.along;
  return { x: YARD.right - yard * yardWide - across, z: YARD.front + along + SET_BACK };
}

/** The fence round so many yards, open where the gate is. */
function fenceRound(yards: number): readonly Standing[] {
  const wide = YARD.wide * yards;
  const middle = (length: number) => (length + 0.5) * LENGTH;
  const alongIt = Array.from({ length: wide }, (_, length) => YARD.right - middle(length));
  const downIt = Array.from({ length: YARD.deep }, (_, length) => YARD.front + middle(length));
  return [
    ...alongIt.map((x) => ({ x, z: YARD.front, turn: 0 })),
    ...alongIt.map((x) => ({ x, z: YARD.front + yardDeep, turn: 180 })),
    ...downIt.filter((_, length) => length !== GATE_AT).map((z) => ({ x: YARD.right, z, turn: 90 })),
    ...downIt.map((z) => ({ x: YARD.right - wide * LENGTH, z, turn: -90 })),
  ];
}
