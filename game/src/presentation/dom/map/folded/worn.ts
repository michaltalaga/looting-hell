import { fraction } from "../../../battle/fraction";
import type { Picture } from "../../../picture";
import { eased } from "./moments";

/** A line that goes up and down by chance, from -1 to 1, about once in every `long`; another number, another line. */
export function wanders(at: number, long: number, which: number): number {
  const place = at / long + which * 57.3;
  const before = Math.floor(place);
  return 2 * between(fraction(before), fraction(before + 1), place - before) - 1;
}

/** The same over a surface: patches of about `long` by `high`. */
export function patches(x: number, y: number, long: number, high: number, which: number): number {
  const down = y / high + which * 13.7;
  const before = Math.floor(down);
  return between(wanders(x, long, before * 3.1 + which), wanders(x, long, (before + 1) * 3.1 + which), down - before);
}

const between = (one: number, other: number, part: number) => one + (other - one) * eased(part);

/** What a shade is made of: the look's points, and whether there are lines in it thinner than one, so that each point is the mean of several places in it. */
export interface Shading {
  readonly isPixelArt: boolean;
  readonly isFine?: boolean;
}

/** In pixel art a shade is one of so many, and where one gives way to the next is ragged. */
const STEPS = 7;
const RAGGED = 0.42;
const FINER = [[-0.33, -0.33], [0, -0.17], [0.33, 0], [-0.17, 0.17], [0.17, 0.33]] as const;
const [DARK, LIGHT] = [[40, 21, 10], [255, 244, 218]] as const;

/** Shades to be laid over parchment, point by point: `shadeAt` says below 0 how much darker it is there, above 0 how much lighter. */
export function shades(width: number, height: number, { isPixelArt, isFine = false }: Shading, shadeAt: (x: number, y: number) => number): Picture {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const shade = isFine && !isPixelArt ? meanOf(shadeAt, x, y) : shadeAt(x, y);
      const strength = isPixelArt ? stepped(Math.abs(shade), x, y) : Math.abs(shade);
      if (strength <= 0) continue;
      const at = 4 * (y * width + x);
      const colour = shade < 0 ? DARK : LIGHT;
      for (let channel = 0; channel < 3; channel += 1) pixels[at + channel] = colour[channel] as number;
      pixels[at + 3] = 255 * Math.min(1, strength);
    }
  }
  return { width, height, pixels };
}

const stepped = (strength: number, x: number, y: number) => Math.round(strength * STEPS + RAGGED * patches(x, y, 3.3, 1.7, 5)) / STEPS;

function meanOf(shadeAt: (x: number, y: number) => number, x: number, y: number): number {
  let sum = 0;
  for (const [right, down] of FINER) sum += shadeAt(x + right, y + down);
  return sum / FINER.length;
}
