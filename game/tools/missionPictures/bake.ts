// Makes the prints on the missions' sheets (npm run bake:missions, or with the ids of some): from each drawing in
// pipeline/sources/mission-pictures/, its paper cleared, its colours thinned and all its empty margin cut away but a
// little. A drawing that runs off its paper is refused, as it would end in a straight line on the parchment.

import { globSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";
import type { Picture } from "../../src/presentation/picture.ts";
import { drawnPart, printed, standsFree } from "./print.ts";

const GAME = join(import.meta.dirname, "..", "..");
const DRAWINGS = join(GAME, "..", "pipeline", "sources", "mission-pictures");
const PRINTS = join(GAME, "src", "themes", "lootingHell", "missionPictures");
/** The largest a print is, in pixels: as a sheet in a large window shows it on a fine screen. */
const LARGEST = { width: 760, height: 620 } as const;
/** The empty margin left round a print, as a share of its width. */
const MARGIN = 0.02;
const QUALITY = 84;

async function read(file: string): Promise<Picture> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, pixels: new Uint8ClampedArray(data) };
}

async function bake(file: string): Promise<void> {
  const print = printed(await read(file));
  const part = drawnPart(print);
  if (!part || !standsFree(print)) throw new Error(`${basename(file)} isn't whole: what is drawn there runs off its paper. Have it drawn anew, free on an empty sheet.`);
  const margin = Math.ceil(part.width * MARGIN);
  const [left, top] = [Math.max(0, part.left - margin), Math.max(0, part.top - margin)];
  const [right, bottom] = [Math.min(print.width, part.left + part.width + margin), Math.min(print.height, part.top + part.height + margin)];
  await sharp(print.pixels, { raw: { width: print.width, height: print.height, channels: 4 } })
    .extract({ left, top, width: right - left, height: bottom - top })
    .resize({ ...LARGEST, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#fff" })
    .webp({ quality: QUALITY })
    .toFile(join(PRINTS, `${basename(file, ".webp")}.webp`));
}

const asked = process.argv.slice(2);
for (const file of globSync(join(DRAWINGS, "*.webp"))) if (asked.length === 0 || asked.includes(basename(file, ".webp"))) await bake(file);
