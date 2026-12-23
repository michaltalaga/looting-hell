// How each of the board's textures is made: its sampler, its size in pixels and how deep its bumps are.

import type { SurfaceTexture } from "../../src/presentation/battle/babylon/surfaceTextures.ts";
import { SURFACE_TEXTURES } from "../../src/presentation/battle/babylon/surfaceTextures.ts";
import type { Sampler } from "./samplers.ts";
import { cobbleSampler, earthSampler, grassSampler, plasterSampler, roofSampler, stoneSampler, thatchSampler, woodSampler } from "./samplers.ts";
import type { SurfaceMaps } from "./surfaceMaps.ts";
import { surfaceMaps } from "./surfaceMaps.ts";

interface Recipe {
  /** Pixels along each side: the board is seen from metres away, so under 256 a metre is plenty, and every byte is downloaded. */
  readonly size: number;
  /** How deep a height of 1 is, in metres. */
  readonly reliefMetres: number;
  readonly sampler: Sampler;
}

const RECIPES: Readonly<Record<SurfaceTexture, Recipe>> = {
  plaster: { size: 768, reliefMetres: 0.015, sampler: plasterSampler(37) },
  stone: { size: 512, reliefMetres: 0.03, sampler: stoneSampler(23) },
  wood: { size: 512, reliefMetres: 0.01, sampler: woodSampler(41) },
  roof: { size: 512, reliefMetres: 0.04, sampler: roofSampler(53) },
  cobble: { size: 512, reliefMetres: 0.035, sampler: cobbleSampler(11) },
  earth: { size: 512, reliefMetres: 0.03, sampler: earthSampler(61) },
  grass: { size: 384, reliefMetres: 0.012, sampler: grassSampler(71) },
  thatch: { size: 512, reliefMetres: 0.03, sampler: thatchSampler(83) },
};

export function bakeTexture(texture: SurfaceTexture, size = RECIPES[texture].size): SurfaceMaps {
  const recipe = RECIPES[texture];
  return surfaceMaps(size, SURFACE_TEXTURES[texture].metres, recipe.reliefMetres, recipe.sampler);
}
