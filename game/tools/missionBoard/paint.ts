import { clamp01, fbm, hash2, lerp, smoothstep, stretchedFbm, valueNoise } from "../textures/noise.ts";

/** A picture as rows of red, green, blue and alpha, each from 0 to 255. */
export interface Painting {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray;
}

type Colour = readonly [number, number, number];

const PARCHMENT = { width: 640, height: 860 };
/** How far in from the picture's sides the sheet's edge lies on average, and how far it wanders, in pixels. */
const EDGE = 20;
const WANDER = 26;
const PALE: Colour = [231, 210, 163];
const TANNED: Colour = [196, 160, 104];
const SCORCHED: Colour = [74, 44, 22];

const BOARD = { width: 1600, height: 960 };
const PLANKS = 7;
/** How long a plank is on average, as a share of the board's width. */
const PLANK_LENGTH = 0.62;
const OAK: Colour = [98, 66, 42];
const ROTTEN: Colour = [44, 31, 24];

/** Noise from -0.5 to 0.5 that never repeats across a picture. */
const wide = (x: number, y: number, seed: number) => valueNoise(x, y, 4096, 4096, seed) - 0.5;

function mix(a: Colour, b: Colour, share: number): [number, number, number] {
  return [lerp(a[0], b[0], share), lerp(a[1], b[1], share), lerp(a[2], b[2], share)];
}

/** Paints a picture point by point; with a step, only every so many points of it, as a small one made quickly. */
function paint(full: { readonly width: number; readonly height: number }, step: number, at: (x: number, y: number) => readonly [number, number, number, number]): Painting {
  const [width, height] = [Math.floor(full.width / step), Math.floor(full.height / step)];
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, alpha] = at(x * step, y * step);
      const first = (y * width + x) * 4;
      pixels[first] = r;
      pixels[first + 1] = g;
      pixels[first + 2] = b;
      pixels[first + 3] = alpha * 255;
    }
  }
  return { width, height, pixels };
}

/** A sheet of old parchment with torn, scorched edges, stained and once folded; see-through around it. */
export function parchment(seed: number, step = 1): Painting {
  const { width, height } = PARCHMENT;
  const folds = [lerp(0.3, 0.42, hash2(1, 0, seed)), lerp(0.62, 0.74, hash2(2, 0, seed))].map((share) => share * height);
  return paint(PARCHMENT, step, (x, y) => {
    const tear = wide(x / 90, y / 90, seed) * WANDER + wide(x / 22, y / 22, seed + 1) * WANDER * 0.45 + wide(x / 6, y / 6, seed + 2) * WANDER * 0.18;
    const corner = Math.max(0, 60 - Math.hypot(Math.min(x, width - x), Math.min(y, height - y))) * 0.35;
    const inside = Math.min(x, width - x, y, height - y) - EDGE - tear - corner;
    if (inside <= 0) return [...SCORCHED, 0];

    const [u, v] = [x / height, y / height];
    const mottled = fbm(u, v, 5, 5, seed + 11);
    const stain = smoothstep(0.56, 0.72, fbm(u, v, 3, 4, seed + 23)) * 0.45;
    const scorch = Math.exp(-inside / 26) * 0.8 + Math.exp(-inside / 5) * 0.35;
    const tanned = mix(PALE, TANNED, clamp01((mottled - 0.32) * 1.5 + stain));
    const [r, g, b] = mix(tanned, SCORCHED, clamp01(scorch * lerp(0.6, 1.15, fbm(u, v, 14, 3, seed + 31))));

    const fibres = 1 + (stretchedFbm(u, v, 60, 260, 2, seed + 41) - 0.5) * 0.1 + (hash2(x, y, seed) - 0.5) * 0.045;
    // A fold catches the light on one side and is dark on the other.
    const fold = folds.reduce((sum, line) => {
      const off = y - line - wide(x / 120, 0, seed + 51) * 8;
      return sum + Math.exp(-Math.abs(off) / 7) * (off < 0 ? 0.055 : -0.1);
    }, 0);
    const light = fibres * (1 + fold) * lerp(1.04, 0.93, y / height);
    return [r * light, g * light, b * light, smoothstep(0, 1.6, inside)];
  });
}

/** Rough, half-rotten planks side by side, each of its own tone, nailed at its ends. */
export function planks(seed: number, step = 1): Painting {
  const { width, height } = BOARD;
  const tall = height / PLANKS;
  return paint(BOARD, step, (x, y) => {
    const warp = wide(x / 400, Math.floor(y / tall) * 7, seed) * 10;
    const rows = (y + warp) / tall;
    const row = Math.floor(rows);
    const fromSeam = Math.min(rows - row, 1 - (rows - row)) * tall;
    // Each row's planks meet somewhere else.
    const along = x / (width * PLANK_LENGTH) + hash2(row, 3, seed);
    const plank = Math.floor(along);
    const fromEnd = Math.min(along - plank, 1 - (along - plank)) * width * PLANK_LENGTH;
    const id = row * 31 + plank;

    const [u, v] = [x / width, y / width];
    const bend = wide(x / 210, y / 60, seed + id) * 0.02;
    const grain = stretchedFbm(u + id * 0.37, v + bend + id * 0.13, 5, 90, 4, seed + 5);
    const rings = 0.5 + 0.5 * Math.sin((v + bend) * 620 + grain * 16);
    const fine = stretchedFbm(u, v, 12, 420, 2, seed + 13);
    const rot = smoothstep(0.5, 0.78, fbm(u, v, 6, 5, seed + 17)) * 0.75;
    const crack = smoothstep(0.72, 0.8, stretchedFbm(u + id * 0.21, v + bend, 7, 330, 2, seed + 19)) * 0.6;

    const [r, g, b] = mix(OAK, ROTTEN, clamp01(rot + (hash2(id, 9, seed) - 0.5) * 0.35));
    const gap = 1 - 0.92 * (1 - smoothstep(1.5, 5, Math.min(fromSeam, fromEnd)));
    const worn = lerp(0.72, 1, smoothstep(3, 22, Math.min(fromSeam, fromEnd)));
    const light = lerp(0.72, 1.14, rings * 0.5 + grain * 0.5) * lerp(0.86, 1.12, fine) * (1 - crack) * gap * worn;

    const nail = nailAt(rows - row, fromEnd, tall);
    return [r * light * nail, g * light * nail, b * light * nail, 1];
  });
}

/** Two nail heads by each plank's end: the dark iron, a speck of light on it, and rust run out round it. */
function nailAt(down: number, fromEnd: number, tall: number): number {
  const off = Math.hypot(fromEnd - 26, (Math.abs(down - 0.5) - 0.24) * tall);
  if (off < 7) return off < 2.2 ? 1.1 : 0.32;
  return lerp(0.55, 1, smoothstep(7, 16, off));
}
