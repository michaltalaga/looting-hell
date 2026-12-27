/** A picture in memory: rows of red, green, blue and alpha, each from 0 to 255, the top row first. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray;
}

/** A colour as red, green and blue, each from 0 to 255. */
export type Rgb = readonly [number, number, number];

const HEX = /^#[0-9a-f]{6}$/i;

/** Whether this is a colour written as `#rrggbb`. */
export function isColour(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

/** The colour written as `#rrggbb`. */
export function rgbOf(hex: string): Rgb {
  if (!HEX.test(hex)) throw new Error(`"${hex}" isn't a colour as #rrggbb`);
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}
