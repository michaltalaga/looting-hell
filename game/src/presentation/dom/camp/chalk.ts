import { fractionOf } from "../../battle/fraction";
import type { ChalkMaker } from "../../camp/campScene";
import { LID } from "../../camp/road/tallyBoard";
import { tallyStrokes } from "../../camp/road/tallyStrokes";
import type { PaintTools } from "../board/sheetDrawing";
import { penStroke, type Point } from "../ink";

/** So many points of the picture go to a metre of the board: more, and pixel art would read but some of them. */
const POINTS = 140;
/** The pen's strokes are bent and frayed by its own measure: so many of those go to a metre, and a stroke comes out so many times as thick as the width it is asked for. */
const PEN = { toAMetre: 75, thicker: 1.5 } as const;
/** Chalk skips over the grain of the wood: so many gaps in it, and how long and thick they are at most, in points. */
const GAPS = { count: 260, long: 5, thick: 1 } as const;
const CHALK = "#ece9e0";

/** Chalks a tally by hand on a picture of nothing else, as large as the room for it on the board. */
export function pageChalk({ makeCanvas }: Pick<PaintTools, "makeCanvas">): ChalkMaker {
  return (count) => {
    const [wide, high] = [Math.round(LID.wide * POINTS), Math.round(LID.high * POINTS)];
    const canvas = makeCanvas(wide, high);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = CHALK;
    context.scale(POINTS / PEN.toAMetre, POINTS / PEN.toAMetre);
    const penned = ([right, down]: Point): Point => [right * PEN.toAMetre, down * PEN.toAMetre];
    for (const [nth, { from, to, thick }] of tallyStrokes(count).entries()) context.fill(new Path2D(penStroke(penned(from), penned(to), (thick * PEN.toAMetre) / PEN.thicker, nth)));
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
    context.fillRect(across * wide, down * high, 1 + long * GAPS.long, 0.4 + thick * GAPS.thick);
  }
  context.globalCompositeOperation = "source-over";
}
