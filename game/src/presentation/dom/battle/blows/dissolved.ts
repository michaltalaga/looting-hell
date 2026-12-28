import type { Picture } from "../../../picture";

/** The order in which each square of 4 by 4 gives up its pixels, evenly spread (Bayer's matrix). */
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

/** Pixel art of which only this share is seen, from 0 to 1: its pixels go one after another, as none of them may be half there. */
export function dissolved({ width, height, pixels }: Picture, seen: number): Picture {
  const left = pixels.slice();
  for (let at = 0; at < width * height; at += 1) {
    const place = ((Math.floor(at / width) % 4) * 4) + ((at % width) % 4);
    if (((ORDER[place] as number) + 0.5) / ORDER.length > seen) left[at * 4 + 3] = 0;
  }
  return { width, height, pixels: left };
}
