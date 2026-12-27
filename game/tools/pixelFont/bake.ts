// Cuts the font of what is written with a quill into pixels, for the missions' sheets in pixel art (npm run bake:font).

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import opentype from "opentype.js";
import { cutIntoPixels } from "./pixelCut.ts";

const GAME = join(import.meta.dirname, "..", "..");
const QUILL = join(GAME, "..", "pipeline", "sources", "fonts", "charm-bold.ttf");
const FONTS = join(GAME, "src", "presentation", "dom", "fonts");
/** How many pixels there are to the size of each cut. A letter is sharp only where each of its pixels is a whole number of the screen's, so a sheet of another size takes another cut instead of stretching one (`parchmentBoard.css`). */
const PIXELS_PER_EM = [16, 18, 21, 24, 28];
/** So little of a pixel is ink where it is filled: with more, the thin strokes that join the thick ones break off. */
const INK_SHARE = 0.35;

/** Basic Latin, Latin-1 and Latin Extended-A, and the punctuation of texts. */
const LETTERS = [[0x20, 0x7e], [0xa0, 0x17f]].flatMap(([from = 0, to = 0]) => Array.from({ length: to - from + 1 }, (_, index) => String.fromCodePoint(from + index)));
const PUNCTUATION = Array.from("‘’“”„–—…−•");
/** The dash between two numbers is as long in this font as the one between two thoughts, so it is written as a hyphen (in `charm-700.woff2` too). */
const WRITTEN_AS = new Map([["–", "-"]]);

const quill = opentype.parse(new Uint8Array(readFileSync(QUILL)).buffer);
for (const pixelsPerEm of PIXELS_PER_EM) {
  const cut = cutIntoPixels(quill, [...LETTERS, ...PUNCTUATION], { name: `Quill in pixels ${pixelsPerEm}`, pixelsPerEm, inkShare: INK_SHARE, writtenAs: WRITTEN_AS });
  writeFileSync(join(FONTS, `quill-in-pixels-${pixelsPerEm}.otf`), new Uint8Array(cut.toArrayBuffer()));
}
