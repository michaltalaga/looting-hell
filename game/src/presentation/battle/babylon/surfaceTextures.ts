/**
 * The textures the board's surfaces are drawn with: made once by `tools/textures` (npm run bake:textures)
 * and served from `public/textures/surfaces`. Each tiles seamlessly over a square this many metres wide.
 */
export const SURFACE_TEXTURES = {
  // Plaster's stains and fallen patches would repeat too plainly on a house's wall every 2 m.
  plaster: { metres: 4 },
  stone: { metres: 2 },
  wood: { metres: 2 },
  roof: { metres: 2 },
  cobble: { metres: 3 },
  earth: { metres: 3 },
  grass: { metres: 3 },
  thatch: { metres: 2 },
} as const;

export type SurfaceTexture = keyof typeof SURFACE_TEXTURES;

/** The maps made for each texture: its colour, and the bumps of its surface (a normal map). */
export const TEXTURE_MAPS = ["albedo", "normal"] as const;
export type TextureMap = (typeof TEXTURE_MAPS)[number];

/** Where the textures are served from, whatever page asks: the content editor's is not at the site's root. */
export const TEXTURE_FOLDER = "/textures/surfaces";

export function textureFile(texture: SurfaceTexture, map: TextureMap): string {
  return `${texture}-${map}.png`;
}
