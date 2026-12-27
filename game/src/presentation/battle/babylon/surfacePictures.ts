import type { SurfaceTexture, TextureMap } from "./surfaceTextures";
import { textureFile } from "./surfaceTextures";

const PICTURES: Readonly<Record<string, string>> = import.meta.glob<string>("./surfaces/*.png", { eager: true, query: "?url&no-inline", import: "default" });

/** Where a map of a texture, made by `tools/textures`, is served. */
export function surfacePicture(texture: SurfaceTexture, map: TextureMap): string {
  const file = textureFile(texture, map);
  const address = PICTURES[`./surfaces/${file}`];
  if (address === undefined) throw new Error(`No ${file} has been made: run npm run bake:textures`);
  return address;
}
