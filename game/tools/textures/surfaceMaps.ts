// Turns a surface sampler into a colour map and a normal map that tile seamlessly.

import { within } from "../../src/domain/shares.ts";
import type { Sample, Sampler } from "./samplers.ts";

/** A texture's maps, RGB, a row at a time from the top. */
export interface SurfaceMaps {
  readonly size: number;
  /** Colour, in sRGB. */
  readonly albedo: Uint8Array;
  /** Which way the surface faces, in the texture's own space (a tangent-space normal map). */
  readonly normal: Uint8Array;
}

const RGB = 3;

const toByte = (x: number) => Math.round(within(x) * 255);

/**
 * Samples every pixel, and works out each pixel's normal from the heights round it. The texture covers
 * `metres` of the world and a height of 1 is `reliefMetres` deep, so the bumps don't depend on the size.
 * The texture's v grows up the surface while its rows go down, so row y is sampled at v = 1 − (y + ½)/size.
 */
export function surfaceMaps(size: number, metres: number, reliefMetres: number, sampler: Sampler): SurfaceMaps {
  const height = new Float32Array(size * size);
  const albedo = new Uint8Array(size * size * RGB);
  const sample: Sample = { height: 0, r: 0, g: 0, b: 0 };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      sampler((x + 0.5) / size, 1 - (y + 0.5) / size, sample);
      const pixel = y * size + x;
      height[pixel] = sample.height;
      albedo.set([toByte(sample.r), toByte(sample.g), toByte(sample.b)], pixel * RGB);
    }
  }
  return { size, albedo, normal: normalMap(height, size, reliefMetres / (2 * (metres / size))) };
}

/** Normals from heights: slopes measured across each pixel's neighbours, wrapping round the edges. */
function normalMap(height: Float32Array, size: number, steepness: number): Uint8Array {
  const normal = new Uint8Array(size * size * RGB);
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)] as number;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const across = (at(x + 1, y) - at(x - 1, y)) * steepness;
      // Rows go down while v goes up, so the slope up the surface is the row above minus the row below.
      const up = (at(x, y - 1) - at(x, y + 1)) * steepness;
      const length = Math.hypot(across, up, 1);
      normal.set([toByte(0.5 - across / length / 2), toByte(0.5 - up / length / 2), toByte(0.5 + 1 / length / 2)], (y * size + x) * RGB);
    }
  }
  return normal;
}
