/** A colour as red, green and blue, each 0 to 255. */
type Rgb = readonly [number, number, number];

/** How opaque a pixel must be to count: see-through pixels are no colour of the picture. */
const OPAQUE = 128;
const CHANNELS = [0, 1, 2] as const;

/**
 * The colours a picture is mostly made of, as `#rrggbb`, the commonest first: its pixels are split again
 * and again in two at the middle of the widest spread of red, green or blue (median cut), and each part's
 * mean is a colour. Gives fewer where the picture has fewer.
 *
 * @param rgba the picture's pixels, four numbers each (red, green, blue, opacity), as a canvas gives them
 */
export function paletteOf(rgba: ArrayLike<number>, count: number): string[] {
  let boxes = [opaquePixels(rgba)].filter((box) => box.length > 0);
  while (boxes.length > 0 && boxes.length < count) {
    const widest = widestBox(boxes);
    if (!widest) break;
    boxes = [...boxes.filter((box) => box !== widest.box), ...halves(widest.box, widest.channel)];
  }
  const colours = boxes.sort((a, b) => b.length - a.length).map((box) => hexOf(meanOf(box)));
  return [...new Set(colours)];
}

function opaquePixels(rgba: ArrayLike<number>): Rgb[] {
  const pixels: Rgb[] = [];
  for (let at = 0; at + 3 < rgba.length; at += 4) if ((rgba[at + 3] ?? 0) >= OPAQUE) pixels.push([rgba[at] ?? 0, rgba[at + 1] ?? 0, rgba[at + 2] ?? 0]);
  return pixels;
}

/** The box whose pixels spread widest in one channel, and that channel; none where every box is one colour. */
function widestBox(boxes: readonly Rgb[][]): { readonly box: Rgb[]; readonly channel: 0 | 1 | 2 } | null {
  let best: { box: Rgb[]; channel: 0 | 1 | 2; spread: number } | null = null;
  for (const box of boxes) {
    for (const channel of CHANNELS) {
      const spread = spreadOf(box, channel);
      if (spread > 0 && (!best || spread > best.spread)) best = { box, channel, spread };
    }
  }
  return best;
}

function spreadOf(box: readonly Rgb[], channel: 0 | 1 | 2): number {
  let low = Infinity;
  let high = -Infinity;
  for (const pixel of box) {
    low = Math.min(low, pixel[channel]);
    high = Math.max(high, pixel[channel]);
  }
  return high - low;
}

/** The box split at its middle value in the channel, never through pixels of one value, so one colour stays whole. */
function halves(box: readonly Rgb[], channel: 0 | 1 | 2): Rgb[][] {
  const sorted = [...box].sort((a, b) => a[channel] - b[channel]);
  const middle = sorted[Math.floor(sorted.length / 2)]?.[channel] ?? 0;
  const below = sorted.filter((pixel) => pixel[channel] < middle);
  const split = below.length > 0 ? middle : middle + 1;
  return [sorted.filter((pixel) => pixel[channel] < split), sorted.filter((pixel) => pixel[channel] >= split)].filter((half) => half.length > 0);
}

function meanOf(box: readonly Rgb[]): Rgb {
  const sum = box.reduce<[number, number, number]>((total, pixel) => [total[0] + pixel[0], total[1] + pixel[1], total[2] + pixel[2]], [0, 0, 0]);
  return [sum[0] / box.length, sum[1] / box.length, sum[2] / box.length];
}

export function hexOf(colour: Rgb): string {
  return `#${colour.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}
