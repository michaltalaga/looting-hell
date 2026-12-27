import type { CanvasBox } from "./pickBox";

/** A picture of the board, in its pixels, and the part of it that nothing lies over, such as the band's portraits. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly clear: () => CanvasBox;
}

/** What is left of a picture beside all that lies over it. Of each such thing it gives up the whole strip at one side that costs it the least. */
export function clearPart(whole: CanvasBox, over: readonly CanvasBox[]): CanvasBox {
  return over.reduce((clear, panel) => (overlaps(clear, panel) ? beside(clear, panel) : clear), whole);
}

function beside(clear: CanvasBox, { left, top, right, bottom }: CanvasBox): CanvasBox {
  const ways: readonly CanvasBox[] = [{ ...clear, left: right }, { ...clear, right: left }, { ...clear, top: bottom }, { ...clear, bottom: top }];
  return ways.reduce((best, way) => (areaOf(way) > areaOf(best) ? way : best));
}

function areaOf({ left, top, right, bottom }: CanvasBox): number {
  return Math.max(0, right - left) * Math.max(0, bottom - top);
}

function overlaps(one: CanvasBox, other: CanvasBox): boolean {
  return one.left < other.right && other.left < one.right && one.top < other.bottom && other.top < one.bottom;
}
