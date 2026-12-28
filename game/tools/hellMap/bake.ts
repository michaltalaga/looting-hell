// Makes the maps of hell (npm run bake:map): from each picture in pipeline/sources/hell-maps/, cut out along the torn edges of its parchment.

import { globSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";
import { cutOut } from "./cutOut.ts";

const GAME = join(import.meta.dirname, "..", "..");
const PICTURES = join(GAME, "..", "pipeline", "sources", "hell-maps");
const MAPS = join(GAME, "src", "themes", "lootingHell", "hellMap");
const QUALITY = 84;

for (const file of globSync(join(PICTURES, "*.webp"))) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, pixels } = cutOut({ width: info.width, height: info.height, pixels: new Uint8ClampedArray(data) });
  await sharp(pixels, { raw: { width, height, channels: 4 } }).webp({ quality: QUALITY }).toFile(join(MAPS, basename(file)));
}
