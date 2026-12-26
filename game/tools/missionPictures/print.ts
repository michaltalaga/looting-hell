/** A picture as rows of red, green, blue and alpha, each from 0 to 255. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray;
}

/** A part of a picture, in its pixels. */
export interface Part {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Paler than the first of these a pixel is paper, darker than the second it is drawn; between them it is the more drawn the darker. Colours count as drawn from this much of a difference between the three of them. */
const PAPER = { from: 232, until: 196, hue: 46 } as const;
/** How much of its strength a wash keeps, and how far it is let down with water, towards white: the prints of the time were tinted thinly. */
const WASH = { strength: 0.78, water: 0.1 } as const;
/** Darker than this it is ink, which stays as it is. */
const INK = 78;
/** Specks smaller than this share of the picture are dust, not drawing. */
const DUST = 0.0003;
/** From this much on a pixel is part of the drawing; round it, so many pixels wide, what is fainter is its soft edge. */
const DRAWN = 0.5;
const SOFT_EDGE = 3;
/** A drawing comes no nearer to the picture's edge than this share of its width: one that does goes on beyond it. */
const CLEAR = 0.012;

const lightness = (red: number, green: number, blue: number) => 0.3 * red + 0.59 * green + 0.11 * blue;

/** How much of a pixel is drawn, from 0 for paper to 1. */
function drawnShare(red: number, green: number, blue: number): number {
  const dark = (PAPER.from - lightness(red, green, blue)) / (PAPER.from - PAPER.until);
  const coloured = (Math.max(red, green, blue) - Math.min(red, green, blue)) / PAPER.hue;
  return Math.max(0, Math.min(1, Math.max(dark, coloured ** 2)));
}

/** A drawing on paper made into a print for a sheet of parchment: its paper cleared to white, dust and all, and its colours let down to thin washes. */
export function printed({ width, height, pixels }: Picture): Picture {
  const share = new Float32Array(width * height);
  for (let at = 0; at < share.length; at += 1) share[at] = drawnShare(...rgb(pixels, at));
  dust(share, width, DUST * width * height);
  const made = new Uint8ClampedArray(pixels.length);
  for (let at = 0; at < share.length; at += 1) made.set([...tinted(rgb(pixels, at), share[at] ?? 0), 255], at * 4);
  return { width, height, pixels: made };
}

function rgb(pixels: Uint8ClampedArray, at: number): [number, number, number] {
  return [pixels[at * 4] ?? 0, pixels[at * 4 + 1] ?? 0, pixels[at * 4 + 2] ?? 0];
}

function tinted(colour: readonly [number, number, number], share: number): [number, number, number] {
  const light = lightness(...colour);
  const wash = Math.max(0, Math.min(1, (light - INK) / INK));
  const thinned = (value: number) => {
    const paler = light + (value - light) * WASH.strength;
    return value + (paler + (255 - paler) * WASH.water - value) * wash;
  };
  return colour.map((value) => 255 + (thinned(value) - 255) * share) as [number, number, number];
}

/** Clears all but the drawing itself: patches of fewer than so many pixels, joined side by side, and the faint haze of the paper wherever none of the drawing is right beside it. */
function dust(share: Float32Array, width: number, smallest: number): void {
  const drawn = new Uint8Array(share.length);
  const seen = new Uint8Array(share.length);
  const isDrawn = (at: number) => (share[at] ?? 0) >= DRAWN;
  for (let first = 0; first < share.length; first += 1) {
    if (seen[first] || !isDrawn(first)) continue;
    const patch = [first];
    seen[first] = 1;
    for (let next = 0; next < patch.length; next += 1) {
      for (const beside of besides(patch[next] as number, width, share.length)) {
        if (seen[beside] || !isDrawn(beside)) continue;
        seen[beside] = 1;
        patch.push(beside);
      }
    }
    if (patch.length >= smallest) { for (const at of patch) drawn[at] = 1; }
  }
  for (let step = 0; step < SOFT_EDGE; step += 1) {
    const wider = drawn.slice();
    for (let at = 0; at < drawn.length; at += 1) if (drawn[at]) { for (const beside of besides(at, width, drawn.length)) wider[beside] = 1; }
    drawn.set(wider);
  }
  for (let at = 0; at < share.length; at += 1) if (!drawn[at]) share[at] = 0;
}

/** The pixels beside one, up, down, left and right of it. */
function besides(at: number, width: number, count: number): readonly number[] {
  const column = at % width;
  return [column > 0 ? at - 1 : -1, column < width - 1 ? at + 1 : -1, at - width, at + width].filter((beside) => beside >= 0 && beside < count);
}

/** The part of a print that holds all that is drawn on it; null for an empty one. */
export function drawnPart({ width, height, pixels }: Picture): Part | null {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (drawnShare(...rgb(pixels, y * width + x)) < DRAWN) continue;
      [left, right] = [Math.min(left, x), Math.max(right, x)];
      [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
    }
  }
  return right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 };
}

/** Whether a drawing stands free on its paper, with none of it cut off by the picture's edge. */
export function standsFree(picture: Picture): boolean {
  const part = drawnPart(picture);
  const clear = CLEAR * picture.width;
  return part !== null && part.left >= clear && part.top >= clear && part.left + part.width <= picture.width - clear && part.top + part.height <= picture.height - clear;
}
