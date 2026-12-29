import { fraction } from "../../../battle/fraction";
import type { Picture } from "../../../picture";

/** A piece that a seal breaks into. */
export interface Shard {
  /** As large as the whole seal, with nothing but this piece on it. */
  readonly picture: Picture;
  /** Its middle. */
  readonly x: number;
  readonly y: number;
  /** How far from the seal's middle that is, of its half. */
  readonly away: number;
  /** Which way it turns as it falls, and how fast, from -0.5 to 0.5. */
  readonly lean: number;
}

/** How a seal breaks. */
export interface BrokenSeal {
  readonly shards: readonly Shard[];
  /** Points of the lines it breaks along, each with how far from the middle it lies. */
  readonly cracks: readonly { readonly x: number; readonly y: number; readonly away: number }[];
}

const PIECES = 17;
/** What is less solid than this is no wax. */
const WAX = 60;
/** The pieces lie round the middle as seeds do in a sunflower. */
const [TURNS, FURTHEST] = [2.4, 0.92] as const;
/** Wax doesn't break along straight lines: so far they run aside, of its size. */
const UNEVEN = 0.022;

/** Works out the pieces of a seal from its picture, which is as wide as it is high. */
export function brokenSeal({ width: side, pixels }: Picture): BrokenSeal {
  const half = side / 2;
  const sites = Array.from({ length: PIECES }, (_, index) => {
    const turn = index * TURNS + fraction(index);
    const far = half * FURTHEST * Math.sqrt((index + 0.4) / PIECES);
    return { x: half + Math.cos(turn) * far, y: half + Math.sin(turn) * far };
  });
  const aside = (x: number, y: number) => Math.sin((x * 23) / side + Math.sin((y * 31) / side) * 2) * side * UNEVEN;
  const nearest = (x: number, y: number): number => {
    let [found, least] = [0, Infinity];
    for (const [index, site] of sites.entries()) {
      const far = (site.x - x) ** 2 + (site.y - y) ** 2;
      if (far < least) [found, least] = [index, far];
    }
    return found;
  };
  /** Which piece each point is of; -1 is none. */
  const piece = Int8Array.from({ length: side * side }, (_, at) => {
    const [x, y] = [at % side, Math.floor(at / side)];
    return (pixels[at * 4 + 3] as number) < WAX ? -1 : nearest(x + aside(x, y), y + aside(y, x));
  });
  const away = (x: number, y: number) => Math.hypot(x - half, y - half) / half;
  const cracks = [...piece.entries()].flatMap(([at, own]) => {
    const [x, y] = [at % side, Math.floor(at / side)];
    const isApart = (other: number | undefined) => other !== undefined && other >= 0 && other !== own;
    return own >= 0 && ((x > 0 && isApart(piece[at - 1])) || isApart(piece[at - side])) ? [{ x, y, away: away(x, y) }] : [];
  });
  const shards = sites.map(({ x, y }, index) => {
    const own = new Uint8ClampedArray(pixels.length);
    for (const [at, of] of piece.entries()) if (of === index) own.set(pixels.subarray(at * 4, at * 4 + 4), at * 4);
    return { picture: { width: side, height: side, pixels: own }, x, y, away: away(x, y), lean: fraction(index + PIECES) - 0.5 };
  });
  return { shards, cracks };
}
