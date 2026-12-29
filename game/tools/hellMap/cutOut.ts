import type { Picture } from "../../src/presentation/picture.ts";

/** What a thing was laid on to be drawn is black all through; ink on the thing itself is a little less so. */
const BLACK = 7;

/** Clears away the black table that a thing was drawn on, as far as it is joined to the picture's edge. A black spot within the thing stays. */
export function cutOut({ width, height, pixels }: Picture): Picture {
  const made = pixels.slice();
  const isTable = (at: number) => Math.max(pixels[at * 4] ?? 0, pixels[at * 4 + 1] ?? 0, pixels[at * 4 + 2] ?? 0) <= BLACK;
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
