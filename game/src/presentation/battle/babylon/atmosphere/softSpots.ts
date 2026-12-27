import { Constants, RawTexture, Texture } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import { fraction } from "../../fraction";

/** Pixels across a soft round spot; a flame is twice as tall as it is wide. */
const SPOT_SIZE = 64;
const FLAME_WIDTH = 64;
const FLAME_HEIGHT = 128;
/** How far up a flame its widest part sits, as a share of its height, and how much taller than wide it is. */
const FLAME_BELLY = 0.6;
const FLAME_STRETCH = 1.6;
/** How opaque a spot is at its centre, at its shoulder and at its rim, by distance from the centre (0 to 1). */
const SPOT_FALLOFF: readonly (readonly [number, number])[] = [
  [0, 1],
  [0.3, 0.6],
  [1, 0],
];
/** Light on the ground round somebody, who hides its middle: it stays strong for longer. */
const POOL_FALLOFF: readonly (readonly [number, number])[] = [
  [0, 1],
  [0.45, 0.75],
  [0.75, 0.22],
  [1, 0],
];
const FLAME_FALLOFF: readonly (readonly [number, number])[] = [
  [0, 1],
  [0.4, 0.55],
  [1, 0],
];
/** Smoke holds together further out, then ends sooner. */
const SMOKE_FALLOFF: readonly (readonly [number, number])[] = [
  [0, 0.95],
  [0.35, 0.8],
  [0.7, 0.3],
  [1, 0],
];
const CHANNELS = 4;
const OPAQUE = 255;

/** How opaque a spot is at this distance from its centre: straight lines between the falloff's stops. */
function opacityAt(distance: number, falloff: readonly (readonly [number, number])[]): number {
  for (let stop = 1; stop < falloff.length; stop++) {
    const [to, opacity] = falloff[stop] as readonly [number, number];
    const [from, before] = falloff[stop - 1] as readonly [number, number];
    if (distance <= to) return before + ((opacity - before) * (distance - from)) / (to - from);
  }
  return 0;
}

/** White pixels whose opacity fades with the distance `distanceAt` gives for each pixel. */
function whiteFade(scene: Scene, name: string, width: number, height: number, distanceAt: (x: number, y: number) => number, falloff: readonly (readonly [number, number])[]): Texture {
  const pixels = new Uint8Array(width * height * CHANNELS);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * CHANNELS;
      pixels.fill(OPAQUE, at, at + 3);
      pixels[at + 3] = Math.round(OPAQUE * opacityAt(distanceAt(x + 0.5, y + 0.5), falloff));
    }
  }
  // No mipmaps: a raw texture gets none made, and sampling missing ones draws black squares.
  const texture = RawTexture.CreateRGBATexture(pixels, width, height, scene, false, false, Texture.BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
  texture.name = name;
  texture.hasAlpha = true;
  // Its pixels are there from the start, so nothing drawn with it has to wait: an engine that draws nothing never says so itself.
  texture.isBlocking = false;
  return texture;
}

/** A soft round white spot, opaque at its centre: smoke, ash, mist and sparks are drawn with it. */
export function softSpot(scene: Scene): Texture {
  return roundSpot(scene, "soft spot", SPOT_FALLOFF);
}

/** Billows in a puff of smoke: how many lie across it, the largest first, each half as strong as the one before, and how far they push its edge in and out, as a share of its half. */
const BILLOWS = { across: [3, 6, 12], push: 0.9 } as const;

/** A white puff of smoke: a soft spot whose edge and body billow. */
export function smokeSpot(scene: Scene): Texture {
  const half = SPOT_SIZE / 2;
  return whiteFade(scene, "smoke", SPOT_SIZE, SPOT_SIZE, (x, y) => {
    const billow = BILLOWS.across.reduce((sum, across, index) => sum + (patch((x / SPOT_SIZE) * across, (y / SPOT_SIZE) * across) - 0.5) / 2 ** index, 0);
    // The square's own edge stays clear, whatever billows there.
    const out = Math.hypot(x - half, y - half) / half;
    return Math.max(out ** 6, out + BILLOWS.push * billow * (1 - out / 2));
  }, SMOKE_FALLOFF);
}

/** A repeatable number from 0 to 1 that changes smoothly from place to place, in patches 1 wide. */
function patch(x: number, y: number): number {
  const [left, low] = [Math.floor(x), Math.floor(y)];
  const [across, up] = [x - left, y - low].map((share) => share * share * (3 - 2 * share)) as [number, number];
  const at = (right: number, above: number) => fraction((left + right) * 57 + low + above);
  const row = (above: number) => at(0, above) * (1 - across) + at(1, above) * across;
  return row(0) * (1 - up) + row(1) * up;
}

/** A soft round white pool, for light on the ground round somebody. */
export function poolSpot(scene: Scene): Texture {
  return roundSpot(scene, "pool", POOL_FALLOFF);
}

function roundSpot(scene: Scene, name: string, falloff: readonly (readonly [number, number])[]): Texture {
  const half = SPOT_SIZE / 2;
  return whiteFade(scene, name, SPOT_SIZE, SPOT_SIZE, (x, y) => Math.hypot(x - half, y - half) / half, falloff);
}

/** A soft upright teardrop: stacked over each other, these read as tongues of flame. */
export function flameSpot(scene: Scene): Texture {
  const half = FLAME_WIDTH / 2;
  // Row 0 is the texture's bottom: the flame's belly sits low, and it narrows to a tip above.
  const belly = FLAME_HEIGHT * (1 - FLAME_BELLY);
  return whiteFade(scene, "flame", FLAME_WIDTH, FLAME_HEIGHT, (x, y) => Math.hypot(x - half, (y - belly) / FLAME_STRETCH) / half, FLAME_FALLOFF);
}

/** How far up from its foot a shaft of light comes to its full strength, as a share of its height. */
const SHAFT_FOOT = 0.09;

/** An upright shaft of light: brightest along its middle and low down, gone at its sides, its top and, in a round, at its very foot. */
export function shaftSpot(scene: Scene): Texture {
  const half = SPOT_SIZE / 2;
  return whiteFade(scene, "shaft", SPOT_SIZE, FLAME_HEIGHT, (x, y) => {
    const [across, up] = [Math.abs(x - half) / half, y / FLAME_HEIGHT];
    return Math.max(Math.hypot(across, Math.max(0, 1 - up / SHAFT_FOOT)), up ** 2);
  }, SPOT_FALLOFF);
}
