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

/** So many points of the painted planks go into a pixel of those in pixel art, which is 2 wide on the page, so that they are as wide in all. */
const IN_A_PIXEL = 4;
const WOOD = ["#100a07", "#1d130c", "#312217", "#3f2c1c", "#4a3321", "#553924", "#614229"].map(rgbOf);

async function save({ width, height, pixels }: Picture, file: string, lossless = false): Promise<void> {
  await sharp(pixels, { raw: { width, height, channels: 4 } }).webp({ quality: QUALITY, lossless }).toFile(join(FOLDER, file));
}

const board = planks(BOARD_SEED);
await save(board, "board.webp");
await save(pixelled(board, IN_A_PIXEL, { colours: WOOD }), "board-pixel-2.webp", true);
for (const [index, seed] of PARCHMENT_SEEDS.entries()) await save(parchment(seed), `parchment-${index + 1}.webp`);
