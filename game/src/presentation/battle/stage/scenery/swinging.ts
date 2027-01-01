import { eased } from "../../../../domain/shares";
import { Matrix } from "../../../space/matrix";

/** How far a door swings, in degrees, until it lies along the wall, and how long that takes, in seconds. */
const WIDE_OPEN = 172;
const SWING_SECONDS = 0.35;
/** Its hinges come off the middle of the wall as it swings, or it would end in it: as far as the wall is thick, and half as much as the leaf is. */
const LEAF_THICKNESS = 0.06;

/** A door's leaf on its way: how wide it is, how thick the wall it hangs in, how far open it is, from 0 to 1, and which way it swings: 1 in, -1 out to where its front is. */
export interface Swinging {
  readonly width: number;
  readonly wall: number;
  readonly open: number;
  readonly way: 1 | -1;
}

/** How far open a door is so many seconds later that is to be open (1) or shut (0). */
export function swingOn(open: number, bound: 0 | 1, seconds: number): number {
  const step = seconds / SWING_SECONDS;
  return bound === 1 ? Math.min(1, open + step) : Math.max(0, open - step);
}

/** A leaf turned about its hinges, which are on its right as seen from its front, its own -X. */
export function swung({ width, wall, open, way }: Swinging): Matrix {
  const turned = eased(open);
  const off = -way * turned * (wall / 2 + LEAF_THICKNESS / 2);
  return Matrix.Translation(width / 2, 0, 0)
    .multiply(Matrix.RotationY((way * turned * WIDE_OPEN * Math.PI) / 180))
    .multiply(Matrix.Translation(-width / 2, 0, off));
}
