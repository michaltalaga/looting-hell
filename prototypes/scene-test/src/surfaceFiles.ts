// The contract between the texture bake (build time) and the game (load time):
// which surfaces exist, which maps are shipped, and what their files are called.

export const SURFACE_NAMES = ["cobble", "stone", "plaster", "wood"] as const;
export type SurfaceName = (typeof SURFACE_NAMES)[number];

/**
 * Maps shipped for each surface. The materials use a flat roughness, so the
 * roughness the generators compute is not shipped (see bake/surfaceMaps.ts).
 */
export const SHIPPED_MAPS = ["albedo", "normal"] as const;
export type ShippedMap = (typeof SHIPPED_MAPS)[number];

export function surfaceFile(surface: SurfaceName, map: ShippedMap): string {
  return `${surface}-${map}.png`;
}
