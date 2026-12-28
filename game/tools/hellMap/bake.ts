// Makes the maps of hell (npm run bake:map): from each picture in pipeline/sources/hell-maps/, cut out along the torn edges of its parchment.

import { join } from "node:path";
import type { Sharp } from "sharp";
import sharp from "sharp";
import type { Table } from "./cutOut.ts";
import { BLACK_TABLE, cutOut, PALE_TABLE } from "./cutOut.ts";

const GAME = join(import.meta.dirname, "..", "..");
const PICTURES = join(GAME, "..", "pipeline", "sources", "hell-maps");
const MAPS = join(GAME, "src", "themes", "lootingHell", "hellMap");
const QUALITY = 84;

/** One of the pictures: what it was drawn on, and what is done to it once it is cut out. */
interface Drawn {
  readonly table: Table;
  readonly finished?: (picture: Sharp) => Sharp;
}

/** The roll is made as yellow as the map's parchment, and nothing is left round it, as it fills the room the map has for it. */
const DRAWN: Readonly<Record<string, Drawn>> = {
  "funnel.webp": { table: PALE_TABLE },
  "roll.webp": { table: BLACK_TABLE, finished: (picture) => picture.linear([0.93, 0.86, 0.72, 1], [0, 0, 0, 0]).trim({ background: "#0000" }) },
};

for (const [file, { table, finished = (picture: Sharp) => picture }] of Object.entries(DRAWN)) {
  const { data, info } = await sharp(join(PICTURES, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, pixels } = cutOut({ width: info.width, height: info.height, pixels: new Uint8ClampedArray(data) }, table);
  await finished(sharp(pixels, { raw: { width, height, channels: 4 } })).webp({ quality: QUALITY }).toFile(join(MAPS, file));
}
