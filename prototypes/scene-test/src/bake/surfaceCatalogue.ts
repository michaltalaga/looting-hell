// Build time only (run by scripts/bake-textures.mjs); the game never imports this.
// Which sampler, resolution and scale each surface is baked with.

import type { SurfaceName } from "../surfaceFiles";
import { generateSurfaceMaps, type SurfaceMaps } from "./surfaceMaps";
import { cobbleSampler, plasterSampler, type Sampler, stoneSampler, woodSampler } from "./surfaceSamplers";

interface SurfaceSpec {
  /** Pixels along each side. */
  size: number;
  /** World size one tile covers, in metres. */
  tileMeters: number;
  /** Depth of the full height range, in metres. */
  reliefMeters: number;
  sampler: () => Sampler;
}

const SURFACE_SPECS: Record<SurfaceName, SurfaceSpec> = {
  cobble: { size: 1024, tileMeters: 3, reliefMeters: 0.035, sampler: () => cobbleSampler(11) },
  stone: { size: 1024, tileMeters: 2, reliefMeters: 0.03, sampler: () => stoneSampler(23) },
  plaster: { size: 512, tileMeters: 2, reliefMeters: 0.015, sampler: () => plasterSampler(37) },
  wood: { size: 512, tileMeters: 2, reliefMeters: 0.01, sampler: () => woodSampler(41) },
};

export function bakeSurface(name: SurfaceName): SurfaceMaps {
  const spec = SURFACE_SPECS[name];
  return generateSurfaceMaps(spec.size, spec.tileMeters, spec.reliefMeters, spec.sampler());
}
