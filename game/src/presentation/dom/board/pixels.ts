/** A colour as red, green and blue, each from 0 to 255. */
export type Colour = readonly [number, number, number];

/** A picture as rows of red, green, blue and alpha, each from 0 to 255. */
export interface Points {
  readonly wide: number;
  readonly high: number;
  readonly bytes: Uint8ClampedArray;
}

/** The few colours a picture is brought to as pixel art. */
export interface Paints {
  /** What lines are drawn in: a pixel takes it as soon as enough of it is that dark, so that lines hold together. */
  readonly ink?: Colour;
  readonly colours: readonly Colour[];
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
export function pixelled({ wide, high, bytes }: Points, across: number, { ink, colours, onPaper = false }: Paints): Points {
  const [columns, rows] = [Math.floor(wide / across), Math.floor(high / across)];
  const made = new Uint8ClampedArray(columns * rows * 4);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const seen = pixelOf(bytes, wide, column * across, row * across, across, ink !== undefined);
      if (seen.alpha < THERE) continue;
      const colour = ink && seen.inked >= INKED.share ? ink : onPaper && isPaper(seen.mean) ? null : nearest(seen.mean, colours);
      if (colour) made.set([...colour, 255], (row * columns + column) * 4);
    }
  }
  return { wide: columns, high: rows, bytes: made };
}

/** What a square of a picture holds: how opaque it is, how much of it is ink, and the mean colour of the rest. */
function pixelOf(bytes: Uint8ClampedArray, wide: number, left: number, top: number, across: number, hasInk: boolean): { readonly alpha: number; readonly inked: number; readonly mean: Colour } {
  let [alpha, dark, red, green, blue, counted] = [0, 0, 0, 0, 0, 0];
  for (let y = top; y < top + across; y += 1) {
    for (let x = left; x < left + across; x += 1) {
      const at = (y * wide + x) * 4;
      const [r = 0, g = 0, b = 0, a = 0] = bytes.subarray(at, at + 4);
      alpha += a;
      if (hasInk && a >= THERE && lightness([r, g, b]) < INKED.below) {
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

function lightness([red, green, blue]: Colour): number {
  return 0.3 * red + 0.59 * green + 0.11 * blue;
}

function isPaper(colour: Colour): boolean {
  return lightness(colour) >= PAPER.from && Math.max(...colour) - Math.min(...colour) <= PAPER.hue;
}

function nearest(colour: Colour, colours: readonly Colour[]): Colour | null {
  return colours.reduce<Colour | null>((best, each) => (best === null || apart(each, colour) < apart(best, colour) ? each : best), null);
}

/** How far apart two colours look, more or less: people see green best and blue least, and red more in bright colours. */
function apart(a: Colour, b: Colour): number {
  const red = (a[0] + b[0]) / 510;
  return (2 + red) * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + (3 - red) * (a[2] - b[2]) ** 2;
}
