import { mix, pixelAt } from "./picture.ts";
import type { Box, Picture, Rgba } from "./picture.ts";

/** The ring round the edge the ground is read from, as a share of the picture's shorter side. */
const RING_SHARE = 0.03;
/** Colours are sorted into this many steps per channel to find the commonest. */
const BUCKETS = 16;

/** The plain ground round a drawn piece. */
export interface Ground {
  readonly colour: Rgba;
  /** The share of the ring round the picture's edge that is that colour, 0 to 1: low where there is no plain ground. */
  readonly evenness: number;
}

/** The ground's colour: the commonest in a ring round the picture's edge, so a thin line AI drew there doesn't count. */
export function groundOf(picture: Picture): Ground {
  const ring = Math.max(1, Math.round(Math.min(picture.width, picture.height) * RING_SHARE));
  const buckets = new Map<number, { count: number; colour: Rgba }>();
  const inRing: Rgba[] = [];
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      if (x >= ring && y >= ring && x < picture.width - ring && y < picture.height - ring) continue;
      const colour = pixelAt(picture, x, y);
      inRing.push(colour);
      const key = colour.slice(0, 3).reduce((sum, channel) => sum * BUCKETS + Math.floor((channel * BUCKETS) / 256), 0);
      const bucket = buckets.get(key) ?? { count: 0, colour };
      bucket.count += 1;
      bucket.colour = mix(bucket.colour, colour, 1 / bucket.count);
      buckets.set(key, bucket);
    }
  }
  const colour = [...buckets.values()].sort((a, b) => b.count - a.count)[0]?.colour ?? pixelAt(picture, 0, 0);
  return { colour, evenness: inRing.filter((other) => difference(other, colour) < NEAR).length / inRing.length };
}

/** A channel this far from the ground's is still the ground, with the grain AI gives it. */
export const NEAR = 16;

/** How far apart two colours are: in the channel that differs most, 0 to 255. */
export function difference(a: Rgba, b: Rgba): number {
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
}

/** How far the middle of a picture stands out from the ground on average, 0 to 255: a dark piece on black hardly does. */
export function standsOut(picture: Picture, ground: Rgba, middle: Box): number {
  let sum = 0;
  for (let y = middle.y; y < middle.y + middle.height; y += 1) {
    for (let x = middle.x; x < middle.x + middle.width; x += 1) sum += difference(pixelAt(picture, x, y), ground);
  }
  return sum / (middle.width * middle.height);
}
