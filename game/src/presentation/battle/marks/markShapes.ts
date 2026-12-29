import type { Circle } from "../../../application/view/battle/boardHighlights";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";

/**
 * The shapes of what is marked on ground that shows no cells, each made of triangles whose corners say how far inside its edge they
 * lie: by that alone a look draws the line along the edge, and what is inside it.
 */
export interface MarkShape {
  readonly positions: number[];
  /** How far inside the edge each corner lies, in metres; less than none outside it. */
  readonly inside: number[];
  readonly indices: number[];
}

/** How wide the line along an edge is, and a way's own line, in metres. */
export const EDGE_LINE = 0.09;
const WAY_LINE = 0.12;
/** What every corner of a line is inside of its edge: all of it is line. */
const ALL_LINE = EDGE_LINE / 2;
/** How far marks lie above the ground, in metres. */
const LIFT = 0.035;
/** How far round each spot that somebody can stand on the ground is marked, in metres: about as far as their own body goes. */
const ROUND_A_SPOT = 0.35;
/** How fine the net is that an area is worked out on, in metres. */
const NET = 0.15;
/** How often the edge of an area is evened out, as it is made up of small spots; each time takes in the next knots of the net. */
const EVENED_OUT = 2;
/** From this far inside its edge an area looks alike everywhere, in metres. */
const DEEP = EDGE_LINE + 0.02;
/** Knots further apart than this in height, in metres, are of two floors. */
const ONE_FLOOR = 0.5;
/** How many corners a ring has. */
const ROUND = 28;

const noShape = (): MarkShape => ({ positions: [], inside: [], indices: [] });

/** Puts shapes together as one. */
export function together(shapes: readonly MarkShape[]): MarkShape {
  const all = noShape();
  for (const { positions, inside, indices } of shapes) {
    const first = all.inside.length;
    for (const one of positions) all.positions.push(one);
    for (const one of inside) all.inside.push(one);
    for (const index of indices) all.indices.push(first + index);
  }
  return all;
}

/** A round spot on the ground, flat or leaning as stairs do: `rise` says how much higher it gets with each metre. */
export function discAt(at: Point, rise: Point, radius: number): MarkShape {
  const height = heightOf(at) + LIFT;
  const rim = Array.from({ length: ROUND }, (_, index) => {
    const turn = (index / ROUND) * Math.PI * 2;
    const [x, z] = [Math.cos(turn) * radius, Math.sin(turn) * radius];
    return [at.x + x, height + rise.x * x + rise.z * z, at.z + z];
  });
  return {
    positions: [at.x, height, at.z, ...rim.flat()],
    inside: [radius, ...rim.map(() => 0)],
    indices: rim.flatMap((_, index) => [0, index + 1, ((index + 1) % ROUND) + 1]),
  };
}

/** A line over these spots, but for this much of it at either end, in metres. */
export function lineOver(way: readonly Point[], leftOut: { readonly first: number; readonly last: number }): MarkShape {
  const spots = shortened(shortened(way, leftOut.first).toReversed(), leftOut.last).toReversed();
  const shape = noShape();
  spots.forEach((at, index) => {
    const [before, after] = [spots[index - 1] ?? at, spots[index + 1] ?? at];
    const [x, z] = [after.x - before.x, after.z - before.z];
    const length = Math.hypot(x, z) || 1;
    const [aside, ahead] = [(-z / length) * (WAY_LINE / 2), (x / length) * (WAY_LINE / 2)];
    for (const way_ of [1, -1]) shape.positions.push(at.x + aside * way_, heightOf(at) + LIFT, at.z + ahead * way_);
    shape.inside.push(ALL_LINE, ALL_LINE);
    if (index > 0) shape.indices.push(index * 2 - 2, index * 2 - 1, index * 2, index * 2 - 1, index * 2 + 1, index * 2);
  });
  return shape;
}

/** A way without its first metres. */
function shortened(way: readonly Point[], metres: number): readonly Point[] {
  let left = metres;
  for (let index = 1; index < way.length; index += 1) {
    const [from, to] = [way[index - 1] as Point, way[index] as Point];
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    if (length > left) {
      const share = left / length;
      const start = { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share, y: heightOf(from) + (heightOf(to) - heightOf(from)) * share };
      return [start, ...way.slice(index)];
    }
    left -= length;
  }
  return [];
}

/** The ground round all of these spots as one area, however many, its edge evened out; where circles are given, only as far as it lies in any of them. */
export function areaRound(spots: readonly Point[], circles: readonly Circle[] = []): MarkShape {
  if (spots.length === 0) return noShape();
  const net = netRound(spots);
  if (circles.length > 0) keepIn(circles, net);
  for (let time = 0; time < EVENED_OUT; time += 1) evenOut(net);
  return wovenOver(net);
}

/** A net over the ground: how far inside the area's edge each knot is, and how high the ground there. */
interface Net {
  readonly columns: number;
  readonly rows: number;
  readonly left: number;
  readonly near: number;
  readonly inside: Float32Array;
  readonly heights: Float32Array;
}

function netRound(spots: readonly Point[]): Net {
  const margin = ROUND_A_SPOT + NET * (EVENED_OUT + 1);
  let [left, right, near, far] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { x, z } of spots) [left, right, near, far] = [Math.min(left, x), Math.max(right, x), Math.min(near, z), Math.max(far, z)];
  // Its knots lie at the same places of the board every time, so an edge holds still while the area grows elsewhere.
  [left, near] = [Math.floor((left - margin) / NET) * NET, Math.floor((near - margin) / NET) * NET];
  const [columns, rows] = [Math.ceil((right + margin - left) / NET) + 1, Math.ceil((far + margin - near) / NET) + 1];
  const inside = new Float32Array(columns * rows).fill(ROUND_A_SPOT - margin);
  const heights = new Float32Array(columns * rows);
  const reach = Math.ceil(margin / NET);
  for (const spot of spots) {
    const height = heightOf(spot);
    const [column, row] = [Math.round((spot.x - left) / NET), Math.round((spot.z - near) / NET)];
    for (let up = Math.max(0, row - reach); up <= Math.min(rows - 1, row + reach); up += 1) {
      const z = near + up * NET - spot.z;
      for (let across = Math.max(0, column - reach); across <= Math.min(columns - 1, column + reach); across += 1) {
        const x = left + across * NET - spot.x;
        const here = ROUND_A_SPOT - Math.sqrt(x * x + z * z);
        const knot = up * columns + across;
        if (here <= (inside[knot] as number)) continue;
        inside[knot] = here;
        heights[knot] = height;
      }
    }
  }
  return { columns, rows, left, near, inside, heights };
}

/** Leaves of the area only what lies in any of these circles. */
function keepIn(circles: readonly Circle[], { columns, rows, left, near, inside }: Net): void {
  for (let row = 0; row < rows; row += 1) {
    const z = near + row * NET;
    for (let column = 0; column < columns; column += 1) {
      const x = left + column * NET;
      let deepest = -Infinity;
      for (const { at, metres } of circles) deepest = Math.max(deepest, metres - Math.hypot(x - at.x, z - at.z));
      const knot = row * columns + column;
      inside[knot] = Math.min(inside[knot] as number, deepest);
    }
  }
}

/** Has each knot take the mean of itself and those beside it, across the net and then along it. */
function evenOut({ columns, rows, inside }: Net): void {
  const before = new Float32Array(inside.length);
  for (const step of [1, columns]) {
    before.set(inside);
    for (let row = 1; row < rows - 1; row += 1) {
      for (let column = 1; column < columns - 1; column += 1) {
        const knot = row * columns + column;
        inside[knot] = ((before[knot - step] as number) + 2 * (before[knot] as number) + (before[knot + step] as number)) / 4;
      }
    }
  }
}

/** The squares of the net that the area reaches into, those deep inside it joined to strips. */
function wovenOver({ columns, rows, left, near, inside, heights }: Net): MarkShape {
  const shape = noShape();
  const isDeep = (knot: number) => (inside[knot] as number) >= DEEP;
  const isLevel = (knots: readonly number[]) => knots.every((knot) => heights[knot] === heights[knots[0] as number]);
  const add = (corners: readonly number[]) => {
    const first = shape.inside.length;
    for (const knot of corners) {
      shape.positions.push(left + (knot % columns) * NET, (heights[knot] as number) + LIFT, near + Math.floor(knot / columns) * NET);
      shape.inside.push(Math.min(DEEP, inside[knot] as number));
    }
    shape.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      const knots = (at: number) => [at, at + 1, at + columns + 1, at + columns];
      const start = row * columns + column;
      const square = knots(start);
      if (!square.some((knot) => (inside[knot] as number) > 0)) continue;
      const high = square.map((knot) => heights[knot] as number);
      if (Math.max(...high) - Math.min(...high) > ONE_FLOOR) continue;
      let end = start;
      if (square.every(isDeep) && isLevel(square)) {
        while (column + end - start < columns - 2 && [end + 2, end + 2 + columns].every((knot) => isDeep(knot) && heights[knot] === heights[start])) end += 1;
      }
      add([start, end + 1, end + columns + 1, start + columns]);
      column += end - start;
    }
  }
  return shape;
}
