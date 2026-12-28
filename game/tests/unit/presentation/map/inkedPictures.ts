import type { Picture } from "../../../../src/presentation/picture";

/** What a small painted picture may look like, each sign so many points wide and high: ` ` parchment, `#` painted dark. */
export const PAINTED = [
  "              ",
  "  ##      ##  ",
  "  ##      ##  ",
  "  ##      ##  ",
  "              ",
] as const;
const SIGN = 10;
const PAPER = [214, 190, 150] as const;
const PAINT = [50, 30, 20] as const;

export const WIDE = PAINTED[0].length * SIGN;
export const HIGH = PAINTED.length * SIGN;

/** The middle of the painted things, in points. */
export const LEFT_THING = { x: 30, y: 25 } as const;
export const RIGHT_THING = { x: 110, y: 25 } as const;
export const EDGE_OF = ({ x, y }: { readonly x: number; readonly y: number }) => ({ x: x - SIGN + 1, y });
export const NOTHING_THERE = { x: 70, y: 25 } as const;

const isPaint = (x: number, y: number) => PAINTED[Math.floor(y / SIGN)]?.[Math.floor(x / SIGN)] === "#";

function made(colourAt: (x: number, y: number) => readonly [number, number, number, number]): Picture {
  const pixels = new Uint8ClampedArray(WIDE * HIGH * 4);
  for (let y = 0; y < HIGH; y += 1) for (let x = 0; x < WIDE; x += 1) pixels.set(colourAt(x, y), (y * WIDE + x) * 4);
  return { width: WIDE, height: HIGH, pixels };
}

/** The painted picture, and the same parchment with nothing on it: see-through but where something is painted, and a little round it. */
export const finished = made((x, y) => [...(isPaint(x, y) ? PAINT : PAPER), 255]);
export const bare = made((x, y) => {
  const isNear = [-6, 0, 6].some((down) => [-6, 0, 6].some((across) => isPaint(x + across, y + down)));
  return [...PAPER, isNear ? 255 : 0];
});

export const pointOf = ({ width, pixels }: Picture, { x, y }: { readonly x: number; readonly y: number }): readonly number[] => [...pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];
