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

/** The picture scaled to the size given, each pixel blended from the four nearest (bilinear). */
export function resized(picture: Picture, width: number, height: number): Picture {
  const scaleX = picture.width / width;
  const scaleY = picture.height / height;
  return drawn(width, height, (x, y) => sampled(picture, (x + 0.5) * scaleX - 0.5, (y + 0.5) * scaleY - 0.5));
}

function sampled(picture: Picture, x: number, y: number): Rgba {
  const left = clamp(Math.floor(x), 0, picture.width - 1);
  const top = clamp(Math.floor(y), 0, picture.height - 1);
  const right = Math.min(left + 1, picture.width - 1);
  const bottom = Math.min(top + 1, picture.height - 1);
  const across = clamp(x - left, 0, 1);
  const down = clamp(y - top, 0, 1);
  const upper = mix(pixelAt(picture, left, top), pixelAt(picture, right, top), across);
  const lower = mix(pixelAt(picture, left, bottom), pixelAt(picture, right, bottom), across);
  return mix(upper, lower, down);
}

/** The colour `amount` of the way from `from` to `to`. */
export function mix(from: Rgba, to: Rgba, amount: number): Rgba {
  return [0, 1, 2, 3].map((channel) => from[channel] + (to[channel] - from[channel]) * amount) as unknown as Rgba;
}

export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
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

export function hexOf(colour: Rgba): string {
  return `#${colour.slice(0, 3).map((channel) => Math.round(clamp(channel, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
}

/** The average colour of the opaque pixels inside the box, or null when it has none. */
export function averageColour(picture: Picture, box: { x: number; y: number; width: number; height: number }): Rgba | null {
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

/** A colour in CIE L*a*b* (D65): lightness 0 to 100, and two axes of hue and colourfulness. */
export type Lab = readonly [number, number, number];

const D65 = [0.95047, 1, 1.08883] as const;
const LAB_EPSILON = 216 / 24389;
const LAB_KAPPA = 24389 / 27;

/** A colour as the eye sorts colours: distances in L*a*b* are about how different two colours look. */
export function labOf(colour: Rgba): Lab {
  const [r, g, b] = colour.map((channel) => linear(channel / 255));
  const [fx, fy, fz] = [
    (0.4124 * r + 0.3576 * g + 0.1805 * b) / D65[0],
    0.2126 * r + 0.7152 * g + 0.0722 * b,
    (0.0193 * r + 0.1192 * g + 0.9505 * b) / D65[2],
  ].map((value) => (value > LAB_EPSILON ? Math.cbrt(value) : (LAB_KAPPA * value + 16) / 116));
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** The opaque colour of an L*a*b* value, clipped to what a screen shows. */
export function colourOfLab([lightness, a, b]: Lab): Rgba {
  const fy = (lightness + 16) / 116;
  const unbend = (f: number) => (f ** 3 > LAB_EPSILON ? f ** 3 : (116 * f - 16) / LAB_KAPPA);
  const x = unbend(fy + a / 500) * D65[0];
  const y = unbend(fy);
  const z = unbend(fy - b / 200) * D65[2];
  const rgb = [3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.204 * y + 1.057 * z];
  return [...rgb.map((value) => clamp(gamma(value), 0, 1) * 255), 255] as unknown as Rgba;
}

function gamma(value: number): number {
  return value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
}

/** A box of pixels inside a picture. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The part of the picture inside the box. */
export function cropped(picture: Picture, box: Box): Picture {
  return drawn(box.width, box.height, (x, y) => pixelAt(picture, box.x + x, box.y + y));
}

/** The picture placed in the middle of a larger one of the ground's colour, with the margin given on every side. */
export function framedIn(picture: Picture, margin: number, ground: Rgba): Picture {
  return drawn(picture.width + 2 * margin, picture.height + 2 * margin, (x, y) => {
    const inside = x >= margin && y >= margin && x < margin + picture.width && y < margin + picture.height;
    return inside ? pixelAt(picture, x - margin, y - margin) : ground;
  });
}
