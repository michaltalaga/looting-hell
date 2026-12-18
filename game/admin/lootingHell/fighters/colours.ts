/** A colour as red, green and blue from 0 to 1. */
export type Rgb = readonly [number, number, number];

const HEX = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
/** Hue names by where their range ends, in degrees. */
const HUES: readonly (readonly [number, string])[] = [
  [15, "red"],
  [40, "orange"],
  [65, "yellow ochre"],
  [160, "green"],
  [200, "teal"],
  [255, "blue"],
  [290, "purple"],
  [340, "crimson"],
  [360, "red"],
];
/** Below this saturation a colour is a grey; below and above these lightnesses, dark or light. */
const GREY_SATURATION = 0.15;
const DARK = 0.3;
const LIGHT = 0.7;
const NEAR_BLACK = 0.1;
const NEAR_WHITE = 0.92;

export function rgbOf(hex: string): Rgb | null {
  const match = HEX.exec(hex.trim());
  return match ? [Number.parseInt(match[1] ?? "0", 16) / 255, Number.parseInt(match[2] ?? "0", 16) / 255, Number.parseInt(match[3] ?? "0", 16) / 255] : null;
}

/** Hue in degrees, saturation and lightness from 0 to 1. */
function hsl([r, g, b]: Rgb): readonly [number, number, number] {
  const most = Math.max(r, g, b);
  const least = Math.min(r, g, b);
  const lightness = (most + least) / 2;
  const span = most - least;
  if (span === 0) return [0, 0, lightness];
  const saturation = span / (1 - Math.abs(2 * lightness - 1));
  const sector = most === r ? ((g - b) / span + 6) % 6 : most === g ? (b - r) / span + 2 : (r - g) / span + 4;
  return [sector * 60, saturation, lightness];
}

/** A colour in words a picture model understands, such as "dark red", since it doesn't read hex codes. */
export function colourWords(colour: Rgb): string {
  const [hue, saturation, lightness] = hsl(colour);
  if (lightness < NEAR_BLACK) return "black";
  if (lightness > NEAR_WHITE) return "white";
  const shade = lightness < DARK ? "dark " : lightness > LIGHT ? "light " : "";
  if (saturation < GREY_SATURATION) return `${shade}grey`;
  const name = HUES.find(([end]) => hue < end)?.[1] ?? "red";
  return name === "orange" && lightness < DARK + 0.1 ? `${shade}brown` : `${shade}${name}`;
}

/** The palette's colour nearest the one given, or the one given when the palette has none. */
export function nearest(palette: readonly Rgb[], colour: Rgb): Rgb {
  const distance = (other: Rgb) => other.reduce((sum, channel, index) => sum + (channel - (colour[index] ?? 0)) ** 2, 0);
  return palette.reduce<Rgb>((best, other) => (distance(other) < distance(best) ? other : best), palette[0] ?? colour);
}

/** The palette's lightest colour, for trim, or the fallback when the palette has none. */
export function lightest(palette: readonly Rgb[], fallback: Rgb): Rgb {
  return palette.reduce<Rgb>((best, other) => (hsl(other)[2] > hsl(best)[2] ? other : best), palette[0] ?? fallback);
}

/** A seed of the theme's own for each thing made from it, so making it again draws the same. */
export function seedFor(seed: number, ...names: readonly string[]): number {
  let mixed = seed;
  for (const letter of names.join("/")) mixed = (mixed * 31 + letter.charCodeAt(0)) % 2147483647;
  return mixed;
}
