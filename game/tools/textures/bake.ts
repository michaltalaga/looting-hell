// Makes the board's textures (npm run bake:textures): every map of every texture in
// src/presentation/battle/babylon/surfaceTextures.ts, as PNG files in the folder beside it, surfaces/,
// with a list saying what they were made from, so a test can tell when they need making again.

import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { SurfaceTexture } from "../../src/presentation/battle/babylon/surfaceTextures.ts";
import { SURFACE_TEXTURES, TEXTURE_MAPS, textureFile } from "../../src/presentation/battle/babylon/surfaceTextures.ts";
import { bakeTexture } from "./catalogue.ts";
import { encodePng } from "./png.ts";

const SRC = join(import.meta.dirname, "..", "..", "src");
const TEXTURES_HOME = join(SRC, "presentation", "battle", "babylon");
export const BAKED_FOLDER = join(TEXTURES_HOME, "surfaces");
/** The list of what was made, and from which sources. */
export const BAKED_LIST = join(BAKED_FOLDER, "baked.json");
/** Everything the pixels depend on. */
const SOURCES = [...readdirSync(import.meta.dirname).filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts")).map((file) => join(import.meta.dirname, file)), join(SRC, "domain", "shares.ts"), join(TEXTURES_HOME, "surfaceTextures.ts")];

/** A fingerprint of the sources the textures are made from, the same on every machine. */
export function sourceHash(): string {
  const hash = createHash("sha256");
  for (const file of [...SOURCES].sort()) hash.update(readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
  return hash.digest("hex").slice(0, 16);
}

function bake(): void {
  mkdirSync(BAKED_FOLDER, { recursive: true });
  const files: string[] = [];
  for (const texture of Object.keys(SURFACE_TEXTURES) as SurfaceTexture[]) {
    const maps = bakeTexture(texture);
    for (const map of TEXTURE_MAPS) {
      writeFileSync(join(BAKED_FOLDER, textureFile(texture, map)), encodePng(maps.size, maps.size, maps[map]));
      files.push(textureFile(texture, map));
    }
  }
  writeFileSync(BAKED_LIST, `${JSON.stringify({ sourceHash: sourceHash(), files }, null, 2)}\n`);
  console.log(`Made ${files.length} texture maps in ${BAKED_FOLDER}`);
}

if (import.meta.main) bake();
