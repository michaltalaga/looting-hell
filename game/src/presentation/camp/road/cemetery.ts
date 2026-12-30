import { fraction, fractionOf } from "../../battle/fraction";
import { besideOf } from "./ground";
import type { GroundPoint, Standing } from "./ground";

/** The cemetery as it stands with so many dead in it: a grave for each, and the ground fenced in for them. */
export interface Cemetery {
  /** A place for each of the dead, in the order they died. */
  readonly graves: readonly Standing[];
  /** Where whoever dies next will lie; null once every place is taken. */
  readonly next: Standing | null;
  /** Every length of the fence, by its middle. */
  readonly fence: readonly Standing[];
  /** The fence from corner to corner, or from a corner to the gate. */
  readonly walls: readonly Wall[];
  /** The middle of the part fenced in last, where the newest graves are. */
  readonly newest: GroundPoint;
}

/** A straight stretch of a fence, from end to end. */
export interface Wall {
  readonly from: GroundPoint;
  readonly to: GroundPoint;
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

/** Who had risen this many levels, as many as there are, gets a stone, and who had risen fewer, but had, a carved board. */
const STONE_FROM = 2;

/** One length of the fence, in metres: the cemetery is measured in these. */
const LENGTH = 2.4;
/** The dead lie in yards side by side, each so many lengths of fence wide and deep; the first starts here, and each next one lies to its left. As many as fit before the valley's side. */
const YARD = { right: -19.6, front: -9.6, wide: 5, deep: 6, most: 3 } as const;
/**
 * A yard's graves: how many side by side, in the middle of it, and how many rows; how far apart their middles are, and how
 * far the last row's are from the yard's back, in metres. Beside each there is room for the earth thrown out of it on one
 * side and for whoever carries somebody up to it on the other, and behind the last row for one of those who carry to turn
 * round with a halberd. The ground before the first row stays free: it is the way from the gate.
 */
const ROWS = { columns: 5, rows: 4, across: 2, along: 2.95, fromBack: 2.5 } as const;
/** Whoever is carried to a grave comes up beside it, so far to its right, in metres, and is then taken over it. */
export const BESIDE_GRAVE = 0.9;
/** No two graves are dug quite alike: each is off its place by up to this much, in metres and degrees. */
const UNEVEN = { off: 0.04, turn: 1.5 } as const;
/** What marks a grave stands at its head, this far behind its middle, in metres (`HEAD` in `pipeline/camp/cemetery.py`). */
const HEAD = 0.84;
/** Once every place is taken, the dead share: whoever comes next lies this far beside whoever lies there, in metres. */
const SHARED = 0.34;

/** Whoever looks in at the graves from outside stands so far from the fence, in so many rows, and so far from the back and from the gate, through which the dead are carried, in metres. */
const LOOKS_IN = { out: 0.8, rows: 3, back: 1.2, gate: 2.6 } as const;

const yardWide = YARD.wide * LENGTH;
const yardDeep = YARD.deep * LENGTH;

/** The gate stands before the fence like a porch, this far out from it, in metres, in the place of the length nearest to the viewer: straight behind it lies the way along the graves, and it hides none of them. It faces the camp. */
const PORCH = 1.6;
export const CEMETERY_GATE: Standing = { x: YARD.right + PORCH, z: YARD.front + LENGTH / 2, turn: 90 };

/** At the back, this one of the lengths of the fence, counted from the right, is left out: there whoever digs the graves comes from their hut. */
const BACK_WAY = 1;

/** The places in the order they are filled: yard by yard from the gate on, in a yard row by row from its back toward the viewer, so that nobody is ever carried past or over those who lie there, and in a row from its middle outward. */
const PLACES: readonly GroundPoint[] = Array.from({ length: YARD.most * ROWS.rows * ROWS.columns }, (_, index) => {
  const row = Math.floor(index / ROWS.columns);
  return placeIn(Math.floor(row / ROWS.rows), row % ROWS.rows, fromTheMiddle(index % ROWS.columns));
});

/** How far to the left the cemetery may ever come, in metres: the valley is as wide. */
export const CEMETERY_END = YARD.right - YARD.most * yardWide;
/** How far along the road its back is, in metres. */
export const CEMETERY_BACK = YARD.front + yardDeep;

/** Lays the cemetery out for so many dead. Nobody who lies there is ever moved, however many come after them. */
export function layCemetery(dead: number): Cemetery {
  const yards = Math.max(...PLACES.slice(0, dead + 1).map(yardOf)) + 1;
  return {
    graves: Array.from({ length: dead }, (_, index) => graveOf(index)),
    next: hasOwnGrave(dead) ? graveOf(dead) : null,
    fence: fenceRound(yards),
    walls: wallsRound(yards),
    newest: { x: YARD.right - (yards - 0.5) * yardWide, z: YARD.front + yardDeep / 2 },
  };
}

/** Outside the fence, on the side of the camp: places in rows along it, the first row so far from it as one leans on it, all looking in at the graves, from the back toward the gate. `apart`: how far one is from the next, in metres. */
export function alongTheFence(apart: number): readonly Standing[] {
  const [back, front] = [YARD.front + yardDeep - LOOKS_IN.back, CEMETERY_GATE.z + LOOKS_IN.gate];
  const along = Array.from({ length: Math.floor((back - front) / apart) + 1 }, (_, nth) => back - nth * apart);
  return Array.from({ length: LOOKS_IN.rows }, (_, row) => YARD.right + LOOKS_IN.out + row * apart).flatMap((x) => along.map((z) => ({ x, z, turn: -90 })));
}

/** Whether the one who died as the `index`th has a grave of their own. */
export const hasOwnGrave = (index: number): boolean => index < PLACES.length;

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

/** Where what marks a grave stands. */
export const headOf = (grave: Standing): Standing => besideOf(grave, { x: 0, out: -HEAD, turn: 0 });

/** In which order those are buried who are brought together, by their graves' numbers: row by row, and in a row from its right end on, as whoever is carried comes up to the right of their grave, where the earth out of the next one lies. */
export function inTurn(one: number, other: number): number {
  const [row, otherRow] = [one, other].map((index) => Math.floor(index / ROWS.columns)) as [number, number];
  return row - otherRow || graveOf(other).x - graveOf(one).x;
}

/** Whether a grave with its heap of earth would be in the way of those who carry somebody to another one, who come from the front of the yard and up to the right of it. */
export function isInTheWayTo(grave: number, to: number): boolean {
  if (grave === to) return false;
  const [at, bound] = [graveOf(grave), graveOf(to)];
  const [right, back] = [(at.x - bound.x) / ROWS.across, (at.z - bound.z) / ROWS.along];
  return back < 0.5 && right > -0.5 && right < 1.5;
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

/** The middle first, then one to the right of it, one to the left, the second to the right and so on. */
function fromTheMiddle(nth: number): number {
  return (nth % 2 === 1 ? 1 : -1) * Math.ceil(nth / 2);
}

function placeIn(yard: number, rowFromBack: number, column: number): GroundPoint {
  return {
    x: YARD.right - (yard + 0.5) * yardWide + column * ROWS.across,
    z: YARD.front + yardDeep - ROWS.fromBack - rowFromBack * ROWS.along,
  };
}

/** The fence round so many yards, open where the gate is and at the back way. */
function fenceRound(yards: number): readonly Standing[] {
  const wide = YARD.wide * yards;
  const middle = (length: number) => (length + 0.5) * LENGTH;
  const alongIt = Array.from({ length: wide }, (_, length) => YARD.right - middle(length));
  const downIt = Array.from({ length: YARD.deep }, (_, length) => YARD.front + middle(length));
  return [
    ...alongIt.map((x) => ({ x, z: YARD.front, turn: 0 })),
    ...alongIt.filter((_, length) => length !== BACK_WAY).map((x) => ({ x, z: YARD.front + yardDeep, turn: 180 })),
    ...downIt.slice(1).map((z) => ({ x: YARD.right, z, turn: 90 })),
    ...downIt.map((z) => ({ x: YARD.right - wide * LENGTH, z, turn: -90 })),
  ];
}

/** The same fence, side by side. */
function wallsRound(yards: number): readonly Wall[] {
  const [left, back] = [YARD.right - yards * yardWide, YARD.front + yardDeep];
  const wayAt = (length: number) => ({ x: YARD.right - length * LENGTH, z: back });
  const fromTheFront = [{ x: YARD.right, z: YARD.front }, { x: left, z: YARD.front }, { x: left, z: back }, wayAt(BACK_WAY + 1)];
  const toTheGate = [wayAt(BACK_WAY), { x: YARD.right, z: back }, { x: YARD.right, z: YARD.front + LENGTH }];
  return [fromTheFront, toTheGate].flatMap((corners) => corners.slice(1).map((to, index) => ({ from: corners[index] as GroundPoint, to })));
}
