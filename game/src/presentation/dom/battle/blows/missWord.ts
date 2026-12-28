import { shareOf } from "../../../../domain/shares";
import { rgbOf } from "../../../picture";
import type { Blow } from "../../../battle/blows/blowDrawings";
import type { BlowPicture } from "./blowPicture";
import { EDGE, writeEdged } from "./edgedWords";
import { slowingDown } from "./motion";

const WORD = "Miss";
const LOOKS = { colour: "#c9b48a", size: 36, edge: 6 } as const;
/** Where the word comes up, beside and over where the blow would have landed, and how far it slips by. */
const FROM = { away: 34, up: 58 } as const;
const SLIPS = { away: 26, up: 10 } as const;
/** When it is there, when it has slipped by, when it begins to go and when it is gone, in seconds. */
const TIMES = { comes: 0.08, slips: 0.35, goes: 1, gone: 1.4 } as const;
/** Half as wide and as high as the word is with its edge. */
const HALF = { wide: 42, high: 22 } as const;
/** All that the word slips over, to either side. */
const WITHIN = { left: -105, top: -95, right: 105, bottom: -32 } as const;

/** A blow that did nothing: a small pale word that slips by. */
export const missWord: BlowPicture = {
  lasts: TIMES.gone,
  within: () => WITHIN,
  says: () => WORD,
  letters: () => LOOKS.size,
  reads: ({ way }) => {
    const [x, y] = [way * (FROM.away + SLIPS.away), -FROM.up - SLIPS.up];
    return { left: x - HALF.wide, top: y - HALF.high, right: x + HALF.wide, bottom: y + HALF.high };
  },
  colours: () => [rgbOf(LOOKS.colour), rgbOf(EDGE)],
  seen: (seconds) => Math.min(shareOf(seconds, 0, TIMES.comes), 1 - shareOf(seconds, TIMES.goes, TIMES.gone)),
  draw(context: CanvasRenderingContext2D, { way }: Blow, seconds: number, font: string) {
    const slipped = slowingDown(shareOf(seconds, 0, TIMES.slips));
    writeEdged(context, WORD, way * (FROM.away + SLIPS.away * slipped), -FROM.up - SLIPS.up * slipped, { ...LOOKS, font });
  },
};
