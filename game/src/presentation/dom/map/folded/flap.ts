import type { Picture } from "../../../picture";
import { patches, shades, wanders } from "./worn";

/** The outside of what is folded is browner and dirtier than its inside: so much of each colour is left. */
const OUTSIDE = [0.847, 0.761, 0.627] as const;
/** How far from the fold it hangs by a flap turns away from the light, in the map's points, and how far the light on its belly reaches. */
const [ROUND, BELLY] = [30, 78] as const;
/** So much higher its free edge stands at the sides than where the wax holds it down. */
const LIFTS = 9;
/** How thick the skin is where it was cut. */
const CUT = 2.2;
/** The longest shadow of its free edge. */
const LONGEST_SHADOW = 44;

/** A flap lying folded on the sheet it is a part of. */
export interface FlapShape {
  /** The look's points for one of the map's. */
  readonly scale: number;
  /** Another flap, another edge. */
  readonly which: number;
  readonly isPixelArt: boolean;
}

/** How far a place of the free edge has come off the sheet: 0 at the wax, 1 at the sides. */
const lifted = (x: number, wide: number) => Math.min(1, Math.max(0, (Math.abs(x - wide / 2) / (wide / 2) - 0.1) / 0.9)) ** 1.4;

/** Where the free edge of a flap runs, down from its highest: cut from a skin by hand, and worn since. */
const freeEdge = (x: number, wide: number, which: number) => LIFTS * (1 - lifted(x, wide)) + 1.6 + 2.6 * wanders(x, 120, which + 70) + 1.5 * wanders(x, 17, which + 71);
/** Where the fold it hangs by runs, up from its lowest: soft, and rubbed round at its corners. */
const softFold = (x: number, wide: number, which: number) => 2.4 + 2.4 * wanders(x, 260, which + 80) + 13 * Math.max(0, 1 - Math.min(x, wide - x) / 15) ** 2;

/** What is folded up, as it lies there: `sheet` is that part of the parchment, turned over. */
export function flap(sheet: Picture, { scale, which, isPixelArt }: FlapShape): Picture {
  const { width, height } = sheet;
  const [wide, high] = [width / scale, height / scale];
  const columns = Array.from({ length: width }, (_, px) => {
    const x = (px + 0.5) / scale;
    return { x, edge: freeEdge(x, wide, which), foot: high - softFold(x, wide, which), off: lifted(x, wide) };
  });
  const lit = shades(width, height, { isPixelArt }, (px, py) => {
    const { x, edge, foot, off } = columns[px] as (typeof columns)[number];
    const y = (py + 0.5) / scale;
    const [over, under] = [y - edge, foot - y];
    if (over < Math.max(CUT, 0.8 / scale)) return 0.42 + 0.2 * wanders(x, 23, which + 72);
    // It never lies flat: it is cockled by the damp.
    const cockled = 0.13 * patches(x, y, 170, 58, which) + 0.05 * patches(x, y, 47, 30, which + 3);
    const round = 0.12 * Math.max(0, 1 - Math.abs(under - ROUND * 1.6) / BELLY) ** 2 - 0.72 * Math.max(0, 1 - under / ROUND) ** 1.9;
    const curls = 0.16 * off * Math.max(0, 1 - over / 40);
    return cockled + round + curls;
  });
  const pixels = new Uint8ClampedArray(sheet.pixels.length);
  for (let at = 0; at < pixels.length; at += 4) {
    const px = (at / 4) % width;
    const { edge, foot } = columns[px] as (typeof columns)[number];
    const there = covered(Math.floor(at / 4 / width), edge * scale, foot * scale, isPixelArt);
    const shade = (lit.pixels[at + 3] as number) / 255;
    for (let channel = 0; channel < 3; channel += 1) {
      pixels[at + channel] = (sheet.pixels[at + channel] as number) * (OUTSIDE[channel] as number) * (1 - shade) + (lit.pixels[at + channel] as number) * shade;
    }
    pixels[at + 3] = (sheet.pixels[at + 3] as number) * there;
  }
  return { width, height, pixels };
}

/** How much of a point lies between two heights; in pixel art all of it or nothing. */
function covered(row: number, from: number, to: number, isPixelArt: boolean): number {
  if (isPixelArt) return row >= Math.round(from) && row < Math.round(to) ? 1 : 0;
  return Math.max(0, Math.min(1, row + 1 - from) - Math.max(0, row + 1 - to));
}

/** The shadow a flap throws on the sheet over its free edge: the further that has come off, the longer. `above`: so far over the flap's top it begins. */
export function edgeShadow(across: number, { scale, which, isPixelArt }: FlapShape): { readonly picture: Picture; readonly above: number } {
  const above = Math.round(LONGEST_SHADOW * scale);
  const wide = across / scale;
  const columns = Array.from({ length: across }, (_, px) => {
    const x = (px + 0.5) / scale;
    return { x, edge: freeEdge(x, wide, which), long: 9 + 27 * lifted(x, wide) + 5 * wanders(x, 90, which + 75) };
  });
  const picture = shades(across, above + Math.round((LIFTS + 8) * scale), { isPixelArt }, (px, py) => {
    const { x, edge, long } = columns[px] as (typeof columns)[number];
    const off = edge - (py + 0.5 - above) / scale;
    return off > long || Math.min(x, wide - x) < 5 ? 0 : -0.58 * (1 - Math.max(0, off) / long) ** 1.3;
  });
  return { picture, above };
}
