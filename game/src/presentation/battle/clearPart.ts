import type { Box } from "../space/spot";

/** A picture of the board, in its pixels, with what lies over it, such as the band's portraits, and the part that nothing lies over. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly over: () => readonly Box[];
  readonly clear: () => Box;
}

/** What is left of a picture beside all that lies over it. Of each such thing it gives up the whole strip at one side that costs it the least. */
export function clearPart(whole: Box, over: readonly Box[]): Box {
  return over.reduce((clear, panel) => (overlaps(clear, panel) ? beside(clear, panel) : clear), whole);
}

function beside(clear: Box, { left, top, right, bottom }: Box): Box {
  const ways: readonly Box[] = [{ ...clear, left: right }, { ...clear, right: left }, { ...clear, top: bottom }, { ...clear, bottom: top }];
  return ways.reduce((best, way) => (areaOf(way) > areaOf(best) ? way : best));
}

function areaOf({ left, top, right, bottom }: Box): number {
  return Math.max(0, right - left) * Math.max(0, bottom - top);
}

export function overlaps(one: Box, other: Box): boolean {
  return one.left < other.right && other.left < one.right && one.top < other.bottom && other.top < one.bottom;
}
