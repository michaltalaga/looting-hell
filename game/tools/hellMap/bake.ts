// Makes the map of hell (npm run bake:map) from the pictures in pipeline/sources/hell-maps/: one for each level, drawn no further down than that; the seals; and the quill and the brush it is drawn by, cut out along their edges.

import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Sharp } from "sharp";
import sharp from "sharp";
import type { Picture } from "../../src/presentation/picture.ts";
import { RIMS } from "../../src/themes/lootingHell/hellMap/rims.ts";
import { cutOut } from "./cutOut.ts";
import { knownSheet } from "./knownSheet.ts";

const GAME = join(import.meta.dirname, "..", "..");
const PICTURES = join(GAME, "..", "pipeline", "sources", "hell-maps");
const MAPS = join(GAME, "src", "themes", "lootingHell", "hellMap");
const TOOLS = join(GAME, "src", "presentation", "dom", "map", "drawn");
/** The map is long, and its paint hides more than the wax and the feather do. */
const QUALITY = { map: 78, thing: 84 } as const;
/** So many points wide are the quill, the brush and a seal: about as many as they are ever shown with. */
const TOOL_WIDE = 520;
const SEAL_WIDE = 336;
/** The level at the bottom, whose picture is all of the map. */
const BOTTOM = "the-ice";

for (const file of ["quill.webp", "brush.webp"]) await write(asSharp(cutOut(await read(file))).trim({ background: "#0000" }).resize(TOOL_WIDE), QUALITY.thing, TOOLS, file);
for (const file of await readdir(join(PICTURES, "seals"))) await write(sharp(join(PICTURES, "seals", file)).resize(SEAL_WIDE), QUALITY.thing, MAPS, "seals", file);

const map = await read("nine-levels.webp");
const bare = await read("bare.webp");
await write(asSharp(map), QUALITY.map, MAPS, `${BOTTOM}.webp`);
for (const [level, rim] of Object.entries(RIMS)) await write(asSharp(knownSheet(map, bare, rim)), QUALITY.map, MAPS, `${level}.webp`);

async function read(file: string): Promise<Picture> {
  const { data, info } = await sharp(join(PICTURES, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, pixels: new Uint8ClampedArray(data) };
}

function asSharp({ width, height, pixels }: Picture): Sharp {
  return sharp(pixels, { raw: { width, height, channels: 4 } });
}

async function write(picture: Sharp, quality: number, ...path: readonly string[]): Promise<void> {
  await picture.webp({ quality }).toFile(join(...path));
}
