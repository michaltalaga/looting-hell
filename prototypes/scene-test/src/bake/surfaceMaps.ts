// Build time only (run by scripts/bake-textures.mjs); the game never imports this.
// Turns a surface sampler into texture maps that tile seamlessly.

import { clamp01 } from "../noise";
import type { Sample, Sampler } from "./surfaceSamplers";

export interface SurfaceMaps {
  size: number;
  /** RGB, sRGB colour. */
  albedo: Uint8Array;
  /** RGB, tangent-space normal. */
  normal: Uint8Array;
  /** One channel, linear. Generated but not shipped yet. */
  roughness: Uint8Array;
}

const RGB = 3;

function toByte(x: number): number {
  return Math.round(clamp01(x) * 255);
}

/**
 * Runs a sampler over every pixel and derives a tangent-space normal map from
 * the height channel. tileMeters is how much world space one tile covers and
 * reliefMeters how deep a height of 1 is, so normals don't depend on resolution.
 */
export function generateSurfaceMaps(size: number, tileMeters: number, reliefMeters: number, sampler: Sampler): SurfaceMaps {
  const n = size * size;
  const height = new Float32Array(n);
  const albedo = new Uint8Array(n * RGB);
  const roughness = new Uint8Array(n);
  const normal = new Uint8Array(n * RGB);
  const s: Sample = { h: 0, r: 0, g: 0, b: 0, rough: 1 };

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      sampler((x + 0.5) / size, v, s);
      const i = y * size + x;
      height[i] = s.h;
      albedo[i * RGB] = toByte(s.r);
      albedo[i * RGB + 1] = toByte(s.g);
      albedo[i * RGB + 2] = toByte(s.b);
      roughness[i] = toByte(s.rough);
    }
  }

  const k = reliefMeters / (2 * (tileMeters / size));
  for (let y = 0; y < size; y++) {
    const yu = ((y - 1 + size) % size) * size;
    const yd = ((y + 1) % size) * size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size;
      const xr = (x + 1) % size;
      const sx = (height[row + xr] - height[row + xl]) * k;
      const sy = (height[yd + x] - height[yu + x]) * k;
      const inv = 1 / Math.sqrt(sx * sx + sy * sy + 1);
      const o = (row + x) * RGB;
      normal[o] = toByte(-sx * inv * 0.5 + 0.5);
      normal[o + 1] = toByte(-sy * inv * 0.5 + 0.5);
      normal[o + 2] = toByte(inv * 0.5 + 0.5);
    }
  }
  return { size, albedo, normal, roughness };
}
