// Cuts the font of what is written with a quill into pixels, for the missions' sheets in pixel art (npm run bake:font).

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import opentype from "opentype.js";
import { cutIntoPixels } from "./pixelCut.ts";
import type { PixelCut } from "./pixelCut.ts";

const GAME = join(import.meta.dirname, "..", "..");
const QUILL = join(GAME, "..", "pipeline", "sources", "fonts", "jim-nightshade.ttf");
const PIXEL_QUILL = join(GAME, "src", "presentation", "dom", "fonts", "quill-in-pixels.otf");
/** A name of its own, as the font's licence keeps "Jim Nightshade" for the font as it was drawn. How many pixels there are to its size is what `parchmentBoard.css` sets its sizes by. */
const CUT: PixelCut = { name: "Quill in pixels", pixelsPerEm: 22, inkShare: 0.4 };

/** Basic Latin, Latin-1 and Latin Extended-A, and the punctuation of texts. */
const LETTERS = [[0x20, 0x7e], [0xa0, 0x17f]].flatMap(([from = 0, to = 0]) => Array.from({ length: to - from + 1 }, (_, index) => String.fromCodePoint(from + index)));
const PUNCTUATION = Array.from("‘’“”„–—…−•");

const quill = opentype.parse(new Uint8Array(readFileSync(QUILL)).buffer);
writeFileSync(PIXEL_QUILL, new Uint8Array(cutIntoPixels(quill, [...LETTERS, ...PUNCTUATION], CUT).toArrayBuffer()));
