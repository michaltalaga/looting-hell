import type { Picture } from "../../../picture";
import { patches, shades, wanders } from "./worn";

/** So far a crease shades the sheet over it and under it, in the map's points. */
const [OVER, UNDER] = [46, 64] as const;
/** How dark it is over the crease, how light under it, and how much of either there is in every place. */
const [DARKENS, LIGHTENS, EVERYWHERE] = [0.27, 0.24, 0.62] as const;
/** Half as wide as this is its line. */
const LINE = 1.1;
/** Cracks run out of it about once in so much of it, so far at the least and so much further here and there. */
const CRACKS = { every: 74, long: 17, longer: 15, wide: 1.6, dark: 0.34 } as const;

/** Shades laid over a sheet: the row `middle` of them lies on the fold. */
export interface Crease {
  readonly picture: Picture;
  readonly middle: number;
}

/**
 * Where a sheet was folded once: it never lies quite flat again, so it falls away from the light over the crease and
 * comes into it under that, and the crease itself is no line but a trace, rubbed pale here, broken and dirty there.
 * `scale`: the look's points for one of the map's. `which`: another crease, another trace.
 */
export function crease(wide: number, scale: number, which: number, isPixelArt: boolean): Crease {
  const middle = Math.round(OVER * scale);
  const line = isPixelArt ? Math.max(0.5 / scale, LINE) : LINE;
  const picture = shades(wide, middle + Math.round(UNDER * scale), { isPixelArt, isFine: true }, (px, py) => {
    const [x, y] = [(px + 0.5) / scale, (py + 0.5 - middle) / scale];
    const off = y - runs(x, which);
    return (Math.abs(off) < line && trace(x, which)) || (!isPixelArt && crack(x, off, which)) || bent(x, y, off, line, which);
  });
  return { picture, middle };
}

/** Nobody folds a skin along a ruler. */
const runs = (x: number, which: number) => 4.6 * wanders(x, 230, which) + 1.7 * wanders(x, 41, which + 9);

/** The crease itself; nothing where it can't be told from what is round it. */
function trace(x: number, which: number): number {
  const rubbed = wanders(x, 46, which + 40) + 0.6 * wanders(x, 15, which + 41);
  if (rubbed > 0.3) return 0.2 + 0.4 * Math.min(1, rubbed);
  return rubbed < -0.3 ? -0.24 - 0.26 * Math.min(1, -rubbed) : 0;
}

/** How the sheet is bent beside it, in some places more than in others. */
function bent(x: number, y: number, off: number, line: number, which: number): number {
  const much = EVERYWHERE + (1 - EVERYWHERE) * wanders(x, 190, which + 20);
  if (off < 0) return -DARKENS * much * fades(-off / OVER);
  const flaked = off < 3 * line && patches(x, y, 16, 5, which) > 0.45 ? 0.22 : 0;
  return LIGHTENS * much * fades(off / UNDER) + flaked;
}
const fades = (far: number) => (far >= 1 ? 0 : (1 - far) ** 2.2);

/** The cracks beside it: they are hair-thin and run out into nothing. */
function crack(x: number, off: number, which: number): number {
  const place = Math.floor(x / CRACKS.every);
  const [where, long, leans] = [0, 1, 2].map((each) => wanders(place * 10 + each * 3, 1, which + 60)) as [number, number, number];
  if (Math.sign(off) !== Math.sign(leans)) return 0;
  const left = 1 - Math.abs(off) / (CRACKS.long + CRACKS.longer * long);
  const at = (place + 0.5 + 0.38 * where) * CRACKS.every + off * 0.7 * leans + 2.4 * wanders(off, 6, which + place);
  return -CRACKS.dark * Math.max(0, left) * Math.max(0, 1 - Math.abs(x - at) / CRACKS.wide);
}
