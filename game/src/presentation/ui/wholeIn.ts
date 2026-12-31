import type { Spot } from "../space/spot";

/** How large something is in a picture, in pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** How far from the picture's edge something stays that is to be whole in it, in pixels. */
const OFF_EDGE = 8;

/** Where something of this size stands, by the middle of its foot, that is to stand on a spot and be whole in the picture: moved aside no further than that takes. */
export function wholeIn(picture: Size, { x, y }: Spot, { width, height }: Size): Spot {
  const [aside, down] = [width / 2 + OFF_EDGE, height + OFF_EDGE];
  return { x: Math.max(aside, Math.min(picture.width - aside, x)), y: Math.max(down, y) };
}
