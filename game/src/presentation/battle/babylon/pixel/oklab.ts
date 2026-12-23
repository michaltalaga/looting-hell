/** A colour's lightness, from 0 to 1, and its two hues (green to red, blue to yellow), in Oklab, where a step looks alike in every colour. */
export type Oklab = readonly [lightness: number, red: number, yellow: number];

const CHANNELS = [1, 3, 5] as const;
const HEX = 16;

/** The Oklab colour of `#rrggbb`: the same as the shaders' `toLab`. */
export function oklabOf(colour: string): Oklab {
  const [r, g, b] = CHANNELS.map((at) => linear(Number.parseInt(colour.slice(at, at + 2), HEX) / 255)) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** A colour's place on the colour wheel, in radians. */
export function hueOf(colour: string): number {
  const [, red, yellow] = oklabOf(colour);
  return Math.atan2(yellow, red);
}

function linear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}
