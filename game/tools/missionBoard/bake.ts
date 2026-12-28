// Makes the pictures of the missions board (npm run bake:board): its planks, and the sheets of parchment the missions are written on.

import { join } from "node:path";
import sharp from "sharp";
import type { Picture } from "../../src/presentation/picture.ts";
import { rgbOf } from "../../src/presentation/picture.ts";
import { pixelled } from "../../src/presentation/dom/board/pixels.ts";
import { parchment, planks } from "./paint.ts";

const FOLDER = join(import.meta.dirname, "..", "..", "src", "presentation", "dom", "board");
const QUALITY = 82;
const BOARD_SEED = 7;
const PARCHMENT_SEEDS = [11, 29, 47];

/** The planks as pixel art: for each width of its pixels on the page, how many points of the painted ones go into one, so that they are as wide in all. */
const PIXEL_BOARDS = [{ pixel: 2, across: 4 }, { pixel: 3, across: 6 }];
const WOOD = ["#100a07", "#1d130c", "#312217", "#3f2c1c", "#4a3321", "#553924", "#614229"].map(rgbOf);

async function save({ width, height, pixels }: Picture, file: string, lossless = false): Promise<void> {
  await sharp(pixels, { raw: { width, height, channels: 4 } }).webp({ quality: QUALITY, lossless }).toFile(join(FOLDER, file));
}

const board = planks(BOARD_SEED);
await save(board, "board.webp");
for (const { pixel, across } of PIXEL_BOARDS) await save(pixelled(board, across, { colours: WOOD }), `board-pixel-${pixel}.webp`, true);
for (const [index, seed] of PARCHMENT_SEEDS.entries()) await save(parchment(seed), `parchment-${index + 1}.webp`);
