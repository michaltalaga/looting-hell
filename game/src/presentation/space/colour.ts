/** A colour: how much red, green and blue it has, each from 0 to 1, or more for what glows. */
export type Colour = readonly [red: number, green: number, blue: number];

export const WHITE: Colour = [1, 1, 1];

/** A colour by its name in the content, such as "#ffaa00". */
export const colourOf = (hex: string): Colour => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255) as unknown as Colour;
