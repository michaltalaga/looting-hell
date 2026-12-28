import type { Picture } from "../../src/presentation/picture.ts";

/** What a parchment was laid on to be drawn, told from it by its red, green and blue. */
export type Table = (...colour: readonly number[]) => boolean;

export const PALE_TABLE: Table = (...colour) => Math.min(...colour) >= 232;
export const BLACK_TABLE: Table = (...colour) => Math.max(...colour) <= 52;
/** Black all through, under something that has ink on it, which is a little less so. */
export const INK_TABLE: Table = (...colour) => Math.max(...colour) <= 7;

/** Clears away what a map lies on, up to its torn edges: all of the table that is joined to the picture's edge. A spot of its colour within the map stays. */
export function cutOut({ width, height, pixels }: Picture, table: Table): Picture {
  const made = pixels.slice();
  const isTable = (at: number) => table(pixels[at * 4] ?? 0, pixels[at * 4 + 1] ?? 0, pixels[at * 4 + 2] ?? 0);
  const seen = new Uint8Array(width * height);
  const next: number[] = [];
  const look = (x: number, y: number) => {
    const at = y * width + x;
    if (x < 0 || y < 0 || x >= width || y >= height || seen[at] || !isTable(at)) return;
    seen[at] = 1;
    next.push(at);
  };
  for (let x = 0; x < width; x += 1) for (const y of [0, height - 1]) look(x, y);
  for (let y = 0; y < height; y += 1) for (const x of [0, width - 1]) look(x, y);
  for (let at = next.pop(); at !== undefined; at = next.pop()) {
    made[at * 4 + 3] = 0;
    const [x, y] = [at % width, Math.floor(at / width)];
    for (const [across, down] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) look(x + across, y + down);
  }
  return { width, height, pixels: made };
}
