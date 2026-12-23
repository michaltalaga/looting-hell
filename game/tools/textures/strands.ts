// Grass, straw and the like: thin strands strewn over a square that tiles, drawn once into a raster and read from it.

import { lerp, seededStream } from "./noise.ts";

/** Pixels along the raster's side: as fine as the finest texture made from it. */
const RASTER = 512;

export interface StrandLook {
  readonly count: number;
  /** The shortest and the longest strand, and how wide each is, as shares of the square's side. */
  readonly length: readonly [number, number];
  readonly width: number;
  /** The way a strand lies, in whole turns, from a number from 0 to 1 rolled for it. */
  readonly turn: (roll: number) => number;
  readonly seed: number;
}

/** What lies on top at a point: how high it is and which shade its strand has, each from 0 to 1. Bare ground is 0. */
export interface Strand {
  readonly height: number;
  readonly shade: number;
}

/** Strews strands over the square, each with a shade of its own, rising from its root to its tip; later ones lie over earlier ones where they are higher. */
export function strands({ count, length: [shortest, longest], width, turn, seed }: StrandLook): (u: number, v: number) => Strand {
  const random = seededStream(seed);
  const heights = new Float32Array(RASTER * RASTER);
  const shades = new Float32Array(RASTER * RASTER);
  const across = Math.max(1, Math.round(width * RASTER));
  for (let strand = 0; strand < count; strand += 1) {
    const [x, y, shade, lift] = [random() * RASTER, random() * RASTER, random(), random()];
    const angle = turn(random()) * Math.PI * 2;
    const steps = Math.ceil(lerp(shortest, longest, random()) * RASTER);
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    for (let step = 0; step < steps; step += 1) {
      const height = lerp(0.25, 1, step / steps) * lerp(0.6, 1, lift);
      for (let side = 0; side < across; side += 1) {
        const at = cell(x + dx * step - dy * side, y + dy * step + dx * side);
        if (height <= (heights[at] as number)) continue;
        heights[at] = height;
        shades[at] = shade;
      }
    }
  }
  return (u, v) => {
    const at = cell(u * RASTER, v * RASTER);
    return { height: heights[at] as number, shade: shades[at] as number };
  };
}

/** The raster's cell at these pixels, off one edge and on again at the other. */
function cell(x: number, y: number): number {
  const wrapped = (pixels: number) => ((Math.floor(pixels) % RASTER) + RASTER) % RASTER;
  return wrapped(y) * RASTER + wrapped(x);
}
