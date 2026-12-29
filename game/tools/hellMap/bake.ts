// Makes the maps of hell (npm run bake:map), with what they are drawn by: from each picture in pipeline/sources/hell-maps/, cut out along its edges, and of the funnel one for each level, drawn no further down than that, on the parchment that was empty once.

import { join } from "node:path";
import type { Sharp } from "sharp";
import sharp from "sharp";
import type { Picture } from "../../src/presentation/picture.ts";
import { RIMS } from "../../src/themes/lootingHell/hellMap/rims.ts";
import { bareSheet } from "./bareSheet.ts";
import type { Table } from "./cutOut.ts";
import { BLACK_TABLE, cutOut, INK_TABLE, PALE_TABLE } from "./cutOut.ts";
import { knownSheet } from "./knownSheet.ts";

const GAME = join(import.meta.dirname, "..", "..");
const PICTURES = join(GAME, "..", "pipeline", "sources", "hell-maps");
const MAPS = join(GAME, "src", "themes", "lootingHell", "hellMap");
const TOOLS = join(GAME, "src", "presentation", "dom", "map", "drawn");
const QUALITY = 84;
/** So many points wide are the quill and the brush: about as many as they are ever shown with. */
const TOOL_WIDE = 520;

/** One of the pictures: what it was drawn on, and what is done to it once it is cut out. */
interface Drawn {
  readonly table: Table;
  readonly into: string;
  readonly finished?: (picture: Sharp) => Sharp;
}

const asTool = (picture: Sharp) => picture.trim({ background: "#0000" }).resize(TOOL_WIDE);

/** The roll is made as yellow as the map's parchment, and nothing is left round it, the quill and the brush, as each fills the room the map has for it. */
const DRAWN: Readonly<Record<string, Drawn>> = {
  "funnel.webp": { table: PALE_TABLE, into: MAPS },
  "roll.webp": { table: BLACK_TABLE, into: MAPS, finished: (picture) => picture.linear([0.93, 0.86, 0.72, 1], [0, 0, 0, 0]).trim({ background: "#0000" }) },
  "quill.webp": { table: INK_TABLE, into: TOOLS, finished: asTool },
  "brush.webp": { table: INK_TABLE, into: TOOLS, finished: asTool },
};

for (const [file, { table, into, finished = (picture: Sharp) => picture }] of Object.entries(DRAWN)) await write(finished(asSharp(cutOut(await read(file), table))), into, file);

const funnel = cutOut(await read("funnel.webp"), PALE_TABLE);
const bare = bareSheet(funnel, await read("bare.webp"));
for (const [level, rim] of Object.entries(RIMS)) await write(asSharp(knownSheet(funnel, bare, rim)), MAPS, `${level}.webp`);

async function read(file: string): Promise<Picture> {
  const { data, info } = await sharp(join(PICTURES, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, pixels: new Uint8ClampedArray(data) };
}

function asSharp({ width, height, pixels }: Picture): Sharp {
  return sharp(pixels, { raw: { width, height, channels: 4 } });
}

async function write(picture: Sharp, folder: string, file: string): Promise<void> {
  await picture.webp({ quality: QUALITY }).toFile(join(folder, file));
}
