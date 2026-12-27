import type { Picture, Rgb } from "../../picture";

/** The few colours a picture is brought to as pixel art. */
export interface Paints {
  /** What lines are drawn in: a pixel takes it as soon as enough of it is that dark, so that lines hold together. */
  readonly ink?: Rgb;
  readonly colours: readonly Rgb[];
  /** Whether what is as pale as paper is left out, as in a print, whose sheet shows there. */
  readonly onPaper?: boolean;
}

/** Points darker than this are ink, and this much of a pixel must be, for it to be. */
const INKED = { below: 60, share: 0.5 } as const;
/** How opaque a pixel must be to be there at all, of 255. */
const THERE = 128;
/** A point is as pale as paper from this lightness on, if its colours are no further apart than this. */
const PAPER = { from: 205, hue: 34 } as const;

/**
 * Makes pixel art of a picture drawn `across` times as wide and high as it is to have pixels: each pixel is ink where
 * lines run through it, or else the nearest of a few colours to the mean of what it covers.
 */
export function pixelled({ width, height, pixels }: Picture, across: number, { ink, colours, onPaper = false }: Paints): Picture {
  const [columns, rows] = [Math.floor(width / across), Math.floor(height / across)];
  const made = new Uint8ClampedArray(columns * rows * 4);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const seen = pixelOf({ width, pixels }, column * across, row * across, across, ink !== undefined);
      if (seen.alpha < THERE) continue;
      const colour = ink && seen.inked >= INKED.share ? ink : onPaper && isPaper(seen.mean) ? null : nearest(seen.mean, colours);
      if (!colour) continue;
      const at = (row * columns + column) * 4;
      [made[at], made[at + 1], made[at + 2]] = colour;
      made[at + 3] = 255;
    }
  }
  return { width: columns, height: rows, pixels: made };
}

/** What a square of a picture holds: how opaque it is, how much of it is ink, and the mean colour of the rest. Asked of a picture's millions of points while the player waits, so nothing is made anew for each of them. */
function pixelOf({ width, pixels }: Pick<Picture, "width" | "pixels">, left: number, top: number, across: number, hasInk: boolean): { readonly alpha: number; readonly inked: number; readonly mean: Rgb } {
  let alpha = 0;
  let dark = 0;
  let red = 0;
  let green = 0;
  let blue = 0;
  let counted = 0;
  for (let y = top; y < top + across; y += 1) {
    const end = (y * width + left + across) * 4;
    for (let at = (y * width + left) * 4; at < end; at += 4) {
      const r = pixels[at] as number;
      const g = pixels[at + 1] as number;
      const b = pixels[at + 2] as number;
      const a = pixels[at + 3] as number;
      alpha += a;
      if (hasInk && a >= THERE && lightness(r, g, b) < INKED.below) {
        dark += 1;
        continue;
      }
      red += r * a;
      green += g * a;
      blue += b * a;
      counted += a;
    }
  }
  const points = across * across;
  const share = Math.max(counted, 1);
  return { alpha: alpha / points, inked: dark / points, mean: [red / share, green / share, blue / share] };
}

function lightness(red: number, green: number, blue: number): number {
  return 0.3 * red + 0.59 * green + 0.11 * blue;
}

function isPaper([red, green, blue]: Rgb): boolean {
  return lightness(red, green, blue) >= PAPER.from && Math.max(red, green, blue) - Math.min(red, green, blue) <= PAPER.hue;
}

function nearest(colour: Rgb, colours: readonly Rgb[]): Rgb | null {
  let best: Rgb | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const each of colours) {
    const off = apart(each, colour);
    if (off >= least) continue;
    best = each;
    least = off;
  }
  return best;
}

/** How far apart two colours look, more or less: people see green best and blue least, and red more in bright colours. */
function apart(a: Rgb, b: Rgb): number {
  const red = (a[0] + b[0]) / 510;
  return (2 + red) * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + (3 - red) * (a[2] - b[2]) ** 2;
}
