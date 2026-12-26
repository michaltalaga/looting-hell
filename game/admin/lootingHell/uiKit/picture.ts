/** A picture in memory: rows of RGBA pixels, four bytes each, top row first. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray;
}

/** A colour as red, green, blue and alpha, each 0 to 255. */
export type Rgba = readonly [number, number, number, number];

const CHANNELS = 4;
const TRANSPARENT: Rgba = [0, 0, 0, 0];

export function blankPicture(width: number, height: number, fill: Rgba = TRANSPARENT): Picture {
  const pixels = new Uint8ClampedArray(width * height * CHANNELS);
  for (let index = 0; index < pixels.length; index += CHANNELS) pixels.set(fill, index);
  return { width, height, pixels };
}

export function pixelAt(picture: Picture, x: number, y: number): Rgba {
  const index = (y * picture.width + x) * CHANNELS;
  const p = picture.pixels;
  return [p[index], p[index + 1], p[index + 2], p[index + 3]] as unknown as Rgba;
}

/** A new picture of the same size, each pixel given by the function from its place and the old pixel. */
export function mapped(picture: Picture, pixel: (colour: Rgba, x: number, y: number) => Rgba): Picture {
  const out = blankPicture(picture.width, picture.height);
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) out.pixels.set(pixel(pixelAt(picture, x, y), x, y), (y * picture.width + x) * CHANNELS);
  }
  return out;
}

/** A new picture of the size given, each pixel given by the function from its place. */
export function drawn(width: number, height: number, pixel: (x: number, y: number) => Rgba): Picture {
  return mapped(blankPicture(width, height), (_colour, x, y) => pixel(x, y));
}

/**
 * The picture scaled to the size given: each pixel the average of the part of the old picture under it,
 * the clear parts counting for nothing, so a cut edge keeps its colour.
 */
export function resized(picture: Picture, width: number, height: number): Picture {
  const across = overlaps(picture.width, width);
  const down = overlaps(picture.height, height);
  return drawn(width, height, (x, y) => {
    const sum = [0, 0, 0, 0];
    let area = 0;
    for (const [row, rowShare] of down[y] ?? []) {
      for (const [column, columnShare] of across[x] ?? []) {
        const [r, g, b, alpha] = pixelAt(picture, column, row);
        const share = rowShare * columnShare;
        area += share;
        for (const [channel, value] of [r, g, b].entries()) sum[channel] += value * alpha * share;
        sum[3] += alpha * share;
      }
    }
    return sum[3] === 0 ? TRANSPARENT : [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], sum[3] / area];
  });
}

/** For each new pixel along a side, the old ones under it and how much of each: at least a whole one's width, so a picture made larger is blended, not blocky. */
function overlaps(from: number, to: number): readonly (readonly (readonly [number, number])[])[] {
  const scale = from / to;
  const reach = Math.max(scale, 1) / 2;
  return Array.from({ length: to }, (_, index) => {
    const centre = (index + 0.5) * scale;
    const [start, end] = [Math.max(0, centre - reach), Math.min(from, centre + reach)];
    return Array.from({ length: Math.ceil(end) - Math.floor(start) }, (_unused, offset) => {
      const pixel = Math.floor(start) + offset;
      return [pixel, Math.min(end, pixel + 1) - Math.max(start, pixel)] as const;
    }).filter(([, share]) => share > 0);
  });
}

/** The colour `amount` of the way from `from` to `to`. */
export function mix(from: Rgba, to: Rgba, amount: number): Rgba {
  return [0, 1, 2, 3].map((channel) => from[channel] + (to[channel] - from[channel]) * amount) as unknown as Rgba;
}

/** How light a colour is as it is stored, 0 to 255: what to go by in changing one colour into another. */
export function lightness([r, g, b]: Rgba): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** How light a colour looks, 0 to 1 (relative luminance of sRGB, as WCAG measures contrast). */
export function luminance(colour: Rgba): number {
  const [r, g, b] = colour.map((channel) => linear(channel / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function linear(value: number): number {
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** How far apart two colours' lightness is, as WCAG's contrast ratio: 1 for none, 21 for black on white. */
export function contrast(a: Rgba, b: Rgba): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** `#rrggbb` as an opaque colour. */
export function colourOf(hex: string): Rgba {
  const value = /^#([0-9a-f]{6})$/i.exec(hex.trim())?.[1];
  if (!value) throw new Error(`"${hex}" isn't a colour as #rrggbb`);
  return [0, 2, 4].map((at) => Number.parseInt(value.slice(at, at + 2), 16)).concat(255) as unknown as Rgba;
}

/** The average colour of the opaque pixels inside the box, or null when it has none. */
export function averageColour(picture: Picture, box: Box): Rgba | null {
  const sum = [0, 0, 0];
  let count = 0;
  for (let y = box.y; y < box.y + box.height; y += 1) {
    for (let x = box.x; x < box.x + box.width; x += 1) {
      const colour = pixelAt(picture, x, y);
      if (colour[3] === 0) continue;
      for (const channel of [0, 1, 2]) sum[channel] += colour[channel];
      count += 1;
    }
  }
  return count === 0 ? null : [sum[0] / count, sum[1] / count, sum[2] / count, 255];
}

/** A box of pixels inside a picture. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The middle half of a picture, each way: what it is made of, without its edges and what fixes it. */
export function middleHalf({ width, height }: Picture): Box {
  return { x: Math.floor(width / 4), y: Math.floor(height / 4), width: Math.ceil(width / 2), height: Math.ceil(height / 2) };
}

/** The part of the picture inside the box. */
export function cropped(picture: Picture, box: Box): Picture {
  return drawn(box.width, box.height, (x, y) => pixelAt(picture, box.x + x, box.y + y));
}
