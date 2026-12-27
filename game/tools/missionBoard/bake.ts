// Makes the pictures of the missions board (npm run bake:board): its planks, and the sheets of parchment the missions are written on.

import { join } from "node:path";
import sharp from "sharp";
import type { Picture } from "../../src/presentation/picture.ts";
import { parchment, planks } from "./paint.ts";

const FOLDER = join(import.meta.dirname, "..", "..", "src", "presentation", "dom", "board");
const QUALITY = 82;
const BOARD_SEED = 7;
const PARCHMENT_SEEDS = [11, 29, 47];

async function save({ width, height, pixels }: Picture, file: string): Promise<void> {
  await sharp(pixels, { raw: { width, height, channels: 4 } }).webp({ quality: QUALITY }).toFile(join(FOLDER, file));
}

await save(planks(BOARD_SEED), "board.webp");
for (const [index, seed] of PARCHMENT_SEEDS.entries()) await save(parchment(seed), `parchment-${index + 1}.webp`);
