import { normalOf, withNormal } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { cropped, mix, pixelAt } from "../picture.ts";
import type { Box, Picture, Rgba } from "../picture.ts";

/** How far a pixel's colour may be from the ground's (in RGB, 0 to about 441) and still be ground. */
const GROUND_TOLERANCE = 48;
/** The share of a row or column that must differ from the ground for it to hold the piece, so stray specks don't widen the box. */
const LINE_SHARE = 0.03;
/** The ring round the edge the ground's colour is read from, as a share of the shorter side. */
const RING_SHARE = 0.03;
/** Colours are sorted into this many steps per channel to find the commonest. */
const BUCKETS = 16;

/**
 * Finds the piece in AI's drawing: the box of what stands out from the plain ground around it, which
 * is what the guide's border band became however far AI moved or shrank it. The cut that follows
 * fits that box to the piece's size. A drawing with no ground around the piece is kept whole.
 */
export const FIND_STEP: PieceStep = {
  id: "find",
  async run(work, say) {
    const drawing = normalOf(work);
    const box = pieceBox(drawing);
    if (!box) {
      say("Found no plain ground around the piece: keeping the whole drawing.");
      return work;
    }
    return withNormal(work, cropped(drawing, box));
  },
};

/**
 * The box of the rows and columns that differ from the ground, inside the ring round the edge that
 * the ground is read from; null when none do, or all do.
 */
export function pieceBox(picture: Picture): Box | null {
  const ring = ringWidth(picture);
  const ground = groundColour(picture, ring);
  const differs = (x: number, y: number) => distance(pixelAt(picture, x, y), ground) > GROUND_TOLERANCE;
  const rows = Array.from({ length: picture.height }, (_, y) => y >= ring && y < picture.height - ring && countWhere(picture.width, (x) => differs(x, y)) > picture.width * LINE_SHARE);
  const columns = Array.from({ length: picture.width }, (_, x) => x >= ring && x < picture.width - ring && countWhere(picture.height, (y) => differs(x, y)) > picture.height * LINE_SHARE);
  const [top, bottom] = [rows.indexOf(true), rows.lastIndexOf(true)];
  const [left, right] = [columns.indexOf(true), columns.lastIndexOf(true)];
  if (top < 0 || left < 0) return null;
  if (top === ring && left === ring && bottom === picture.height - ring - 1 && right === picture.width - ring - 1) return null;
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** How wide a ring round the picture's edge the ground's colour is read from, in pixels. */
export function ringWidth(picture: Picture): number {
  return Math.max(1, Math.round(Math.min(picture.width, picture.height) * RING_SHARE));
}

/**
 * The ground's colour: the commonest colour in a ring round the picture's edge, so a thin line AI
 * drew along the edge doesn't count.
 */
export function groundColour(picture: Picture, ring: number): Rgba {
  const buckets = new Map<number, { count: number; colour: Rgba }>();
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      if (x >= ring && y >= ring && x < picture.width - ring && y < picture.height - ring) continue;
      const colour = pixelAt(picture, x, y);
      const key = colour.slice(0, 3).reduce((sum, channel) => sum * BUCKETS + Math.floor((channel * BUCKETS) / 256), 0);
      const bucket = buckets.get(key) ?? { count: 0, colour };
      bucket.count += 1;
      bucket.colour = mix(bucket.colour, colour, 1 / bucket.count);
      buckets.set(key, bucket);
    }
  }
  return [...buckets.values()].sort((a, b) => b.count - a.count)[0]?.colour ?? [255, 255, 255, 255];
}

/** How far apart two colours are in RGB, 0 to about 441. */
export function distance(a: Rgba, b: Rgba): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function countWhere(length: number, test: (index: number) => boolean): number {
  let count = 0;
  for (let index = 0; index < length; index += 1) if (test(index)) count += 1;
  return count;
}
