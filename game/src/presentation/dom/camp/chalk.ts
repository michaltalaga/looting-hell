import { fractionOf } from "../../battle/fraction";
import type { ChalkMaker } from "../../camp/campScene";
import { LID } from "../../camp/road/tallyBoard";
import type { PaintTools } from "../board/sheetDrawing";
import { fontReady, pageFont } from "../fonts/pageFont";

/** So many points of the picture go to a metre of the board. */
const POINTS = 420;
/** How large the letters are tried first, how much they are thickened, as a share of that, and how much of the room they fill at most. */
const LETTERS = { size: 300, thicker: 0.035, fills: 0.94 } as const;
/** Chalk skips over the grain of the wood: so many gaps in it, and how long and thick they are at most, in points. */
const GAPS = { count: 900, long: 11, thick: 2.4 } as const;
const CHALK = "#ece9e0";

/** Chalks words by hand on a picture of nothing else, as large as there is room for them on the board. */
export function pageChalk({ makeCanvas }: Pick<PaintTools, "makeCanvas">): ChalkMaker {
  return async (words) => {
    const font = pageFont("--quill");
    await fontReady(font);
    const [wide, high] = [Math.round(LID.wide * POINTS), Math.round(LID.high * POINTS)];
    const canvas = makeCanvas(wide, high);
    const context = canvas.getContext("2d");
    if (!context) return null;
    Object.assign(context, { font: `${LETTERS.size}px ${font}`, fillStyle: CHALK, strokeStyle: CHALK, lineWidth: LETTERS.size * LETTERS.thicker, lineJoin: "round" });
    const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right, actualBoundingBoxAscent: over, actualBoundingBoxDescent: under } = context.measureText(words);
    const scale = LETTERS.fills * Math.min(wide / (left + right + context.lineWidth), high / (over + under + context.lineWidth));
    context.translate(wide / 2, high / 2);
    context.scale(scale, scale);
    const [x, y] = [(left - right) / 2, (over - under) / 2];
    context.fillText(words, x, y);
    context.strokeText(words, x, y);
    context.resetTransform();
    skip(context, wide, high);
    return canvas;
  };
}

/** Leaves gaps where the chalk skipped, the same each time. */
function skip(context: CanvasRenderingContext2D, wide: number, high: number): void {
  context.globalCompositeOperation = "destination-out";
  for (let gap = 0; gap < GAPS.count; gap += 1) {
    const [across, down, long, thick] = ["across", "down", "long", "thick"].map((what) => fractionOf(`${what} ${gap}`)) as [number, number, number, number];
    context.fillRect(across * wide, down * high, 1 + long * GAPS.long, 0.6 + thick * GAPS.thick);
  }
  context.globalCompositeOperation = "source-over";
}
