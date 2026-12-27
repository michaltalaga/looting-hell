import type { Framing } from "./babylon/fieldCamera";
import type { GroundPoint } from "../camp/road/ground";

/** Nothing is taken for nearer than this, in metres, however near it stands. */
const CLOSEST = 0.5;

/** A picture of the place, in pixels. `halfUp`: how far its top edge is from its middle, for each metre away. */
export interface Picture {
  readonly wide: number;
  readonly high: number;
  readonly halfUp: number;
}

/** A part of a picture, in pixels from its top left corner. */
export interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** Something that stands or lies there upright to the viewer: where its middle is, how tall and how wide, in metres. */
export interface Upright {
  readonly at: GroundPoint;
  readonly tall: number;
  readonly wide: number;
}

/** Something that has a weight in a picture: the part of it that it takes, and how much each point of that matters beside other things. */
export interface Weighed {
  readonly box: Box;
  readonly matters: number;
}

/** Where something is seen by a viewer who looks at `foot`. */
export function boxOf({ at, tall, wide }: Upright, foot: GroundPoint, { away, raised, over, aside = 0 }: Framing, { wide: across, high, halfUp }: Picture): Box {
  const down = raised - over;
  // From the viewer's eye: to the right, up and ahead of it.
  const [right, ahead] = [at.x - foot.x, at.z - foot.z + away * Math.cos(raised)];
  const perMetre = high / 2 / halfUp;
  const seen = (up: number): { readonly x: number; readonly y: number; readonly large: number } => {
    const forward = ahead * Math.cos(aside) + right * Math.sin(aside);
    const deep = forward * Math.cos(down) - up * Math.sin(down);
    const large = perMetre / Math.max(CLOSEST, deep);
    return { x: across / 2 + (right * Math.cos(aside) - ahead * Math.sin(aside)) * large, y: high / 2 - (up * Math.cos(down) + forward * Math.sin(down)) * large, large };
  };
  const [bottom, top] = [seen(-away * Math.sin(raised)), seen(tall - away * Math.sin(raised))];
  const half = (wide / 2) * bottom.large;
  return { left: bottom.x - half, right: bottom.x + half, top: top.y, bottom: bottom.y };
}

/**
 * How far to the right whatever is `movable` has to come for a picture this wide to be in balance, in pixels: all in it weighs by
 * how large it is and how much it matters, and rests on the middle, as on a scale.
 */
export function outOfBalance(movable: readonly Weighed[], fixed: readonly Weighed[], wide: number): number {
  const weight = ({ box, matters }: Weighed) => (box.right - box.left) * (box.bottom - box.top) * matters;
  const pull = [...movable, ...fixed].reduce((sum, each) => sum + weight(each) * ((each.box.left + each.box.right - wide) / 2), 0);
  const weights = movable.reduce((sum, each) => sum + weight(each), 0);
  return weights > 0 ? -pull / weights : 0;
}

/** Whether two parts of a picture lie over each other. */
export const overlap = (one: Box, other: Box): boolean => one.left < other.right && other.left < one.right && one.top < other.bottom && other.top < one.bottom;
