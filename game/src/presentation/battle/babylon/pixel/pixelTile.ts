import { fraction } from "../shapeBuilder";

/** Texels along a tile's side; a power of two, so shaders can wrap it cheaply. */
export const TILE_SIZE = 64;

/** How opaque a texel that shines by itself is, out of 255: little enough to tell, enough to keep its colour exact. */
export const SHINING = 128;
const SOLID = 255;

/** A square picture painted pixel by pixel from a few flat colours, that repeats without a seam. */
export class PixelTile {
  readonly bytes = new Uint8Array(TILE_SIZE * TILE_SIZE * 4);
  private drawn = 0;
  private readonly seed: number;

  constructor(base: string, seed: number) {
    this.seed = seed;
    this.rect(0, 0, TILE_SIZE, TILE_SIZE, base);
  }

  /** The next of this tile's repeatable numbers, from 0 up to 1. */
  next(): number {
    this.drawn += 1;
    return fraction(this.seed * 7919 + this.drawn);
  }

  /** The next whole number from 0 up to, not including, this many. */
  upTo(count: number): number {
    return Math.floor(this.next() * count);
  }

  /** Fills a rectangle; what sticks out on one side comes back in on the other. */
  rect(x: number, y: number, width: number, height: number, colour: string): this {
    return this.fill(x, y, width, height, colour, SOLID);
  }

  /** Fills a rectangle with a colour that shines by itself, in light and dark alike. */
  shine(x: number, y: number, width: number, height: number, colour: string): this {
    return this.fill(x, y, width, height, colour, SHINING);
  }

  private fill(x: number, y: number, width: number, height: number, colour: string, opaque: number): this {
    const value = Number.parseInt(colour.slice(1), 16);
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) {
        this.bytes.set([value >> 16, (value >> 8) & 255, value & 255, opaque], (wrapped(row) * TILE_SIZE + wrapped(column)) * 4);
      }
    }
    return this;
  }

  /** Scatters this many short dashes of these colours, up to `longest` texels long. */
  speckle(colours: readonly string[], count: number, longest = 2): this {
    for (let index = 0; index < count; index += 1) this.rect(this.upTo(TILE_SIZE), this.upTo(TILE_SIZE), 1 + this.upTo(longest), 1, colours[this.upTo(colours.length)] as string);
    return this;
  }
}

function wrapped(place: number): number {
  return ((place % TILE_SIZE) + TILE_SIZE) % TILE_SIZE;
}
