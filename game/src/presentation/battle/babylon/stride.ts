import type { ClipRows } from "./bakedBody";

/** A joint that swings forward and back by less than this, in metres, is in no leg that walks. */
const SWINGS = 0.1;
/** A joint that never comes this low, in metres, is no foot. */
const FEET_BELOW = 0.3;
/** A foot stands on the ground while it is this near to as low as it gets, in metres. */
const STANDS_WITHIN = 0.02;
/** Where a joint's height and its way ahead are among the three numbers of a row. */
const HEIGHT = 1;
const AHEAD = 2;

/**
 * How far a body gets with one round of a walk, in metres: as far as its feet push the ground back while they stand on it.
 * It is measured on the model itself, so a new body or walk needs nothing said about it. Null for a body that walks on
 * no feet, such as a worm.
 */
export function strideIn(joints: readonly Float32Array[], walk: ClipRows): number | null {
  const pushes = feetOf(joints, walk).flatMap((foot) => {
    const standsBelow = lowest(foot, walk) + STANDS_WITHIN;
    const stands = (row: number) => at(foot, row, HEIGHT) < standsBelow;
    return rowsOf(walk).slice(1).filter((row) => stands(row - 1) && stands(row)).map((row) => at(foot, row - 1, AHEAD) - at(foot, row, AHEAD));
  });
  const push = median(pushes);
  return push > 0 ? push * (walk.end - walk.start) : null;
}

/** The row of its walk a body shows once it has walked this many metres, so that the foot it stands on stays where it is. It set off this share of the way through the walk. */
export function walkRow(walked: number, stride: number, { start, end }: ClipRows, setOffAt: number): number {
  return start + Math.floor(((setOffAt + walked / stride) % 1) * (end - start));
}

/** The joints a body stands on: each is at some moment the lowest of all that swing. */
function feetOf(joints: readonly Float32Array[], rows: ClipRows): readonly Float32Array[] {
  const swinging = joints.filter((joint) => {
    const ways = rowsOf(rows).map((row) => at(joint, row, AHEAD));
    return Math.max(...ways) - Math.min(...ways) > SWINGS && lowest(joint, rows) < FEET_BELOW;
  });
  return swinging.filter((joint) => rowsOf(rows).some((row) => swinging.every((other) => at(joint, row, HEIGHT) <= at(other, row, HEIGHT))));
}

function lowest(joint: Float32Array, rows: ClipRows): number {
  return Math.min(...rowsOf(rows).map((row) => at(joint, row, HEIGHT)));
}

function at(joint: Float32Array, row: number, axis: number): number {
  return joint[row * 3 + axis] ?? 0;
}

function rowsOf({ start, end }: ClipRows): readonly number[] {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

/** The middle one of these numbers; 0 for none. */
function median(numbers: readonly number[]): number {
  return numbers.toSorted((one, other) => one - other)[Math.floor(numbers.length / 2)] ?? 0;
}
