import type { Picture, Rgb } from "../../../picture";
import { rgbOf } from "../../../picture";

/** The wax, from its dark rim to where the light glints on it, and the sunken field in it. */
interface WaxColours {
  readonly edge: Rgb;
  readonly dark: Rgb;
  readonly mid: Rgb;
  readonly bright: Rgb;
  readonly shine: Rgb;
  readonly within: Rgb;
  readonly field: Rgb;
}

const RED: WaxColours = { edge: rgbOf("#4a0f0e"), dark: rgbOf("#7a1b18"), mid: rgbOf("#a32c26"), bright: rgbOf("#c4443a"), shine: rgbOf("#e0705a"), within: rgbOf("#3a0a0b"), field: rgbOf("#5a1213") };
/** The same under the soot of years. */
const SOOTED: WaxColours = { edge: rgbOf("#120a08"), dark: rgbOf("#1f1310"), mid: rgbOf("#2e1c17"), bright: rgbOf("#40271f"), shine: rgbOf("#5a3a2e"), within: rgbOf("#0f0807"), field: rgbOf("#1a100d") };
/** What stands out of the field. */
const RAISED = { shine: rgbOf("#f7b394"), mid: rgbOf("#e58a70"), dark: rgbOf("#c65a48"), cut: rgbOf("#8c2f27"), shadow: rgbOf("#2e0709") } as const;

/** How far out the sunken field reaches, of the seal's half. */
const FIELD = 0.735;

/**
 * A wax seal in pixel art, so many of its pixels across, lit from the upper left. `sign`: what it is stamped with, in rows of
 * its pixels: `#` stands out of the wax, `o` is a line cut into that. Null is one so black with soot that nothing can be made out on it.
 */
export function stampedWax(sign: readonly string[] | null, size: number): Picture {
  const rows = sign ?? [];
  const wax = sign ? RED : SOOTED;
  const [half, middle] = [size / 2, (size - 1) / 2];
  const [left, top] = [Math.round(middle - ((rows[0]?.length ?? 1) - 1) / 2), Math.round(middle - (rows.length - 1) / 2)];
  const signAt = (x: number, y: number) => rows[y - top]?.[x - left] ?? ".";
  const isOn = (x: number, y: number) => signAt(x, y) !== ".";
  const raised = (x: number, y: number): Rgb => {
    if (signAt(x, y) === "o") return isOn(x - 1, y) && isOn(x + 1, y) ? RAISED.cut : RAISED.shine;
    if (!isOn(x, y - 1) || (!isOn(x - 1, y) && isOn(x, y + 1))) return RAISED.shine;
    return isOn(x, y + 1) && isOn(x + 1, y) ? RAISED.mid : RAISED.dark;
  };
  const field = FIELD * half;
  const colourAt = (x: number, y: number): Rgb | null => {
    const [dx, dy] = [x - middle, y - middle];
    const [away, turn] = [Math.hypot(dx, dy), Math.atan2(dy, dx)];
    const edge = half * (0.955 + 0.03 * Math.sin(turn * 5 + 1) + 0.02 * Math.sin(turn * 9 + 0.5));
    if (away > edge) return null;
    if (away <= field + 0.4) {
      if (isOn(x, y)) return raised(x, y);
      if (isOn(x - 1, y - 1) || isOn(x, y - 1) || isOn(x - 1, y)) return RAISED.shadow;
    }
    if (away <= field) return wax.field;
    const lit = (-dx - dy) / (away * Math.SQRT2 + 1e-6);
    if (away <= field + 1) return lit > -0.2 ? wax.within : wax.dark;
    if (away > edge - 1) return lit < 0.3 ? wax.edge : wax.dark;
    // The rim is round: its outer half looks one way, its inner half the other.
    return rim(away > (field + edge) / 2 ? lit : -lit, wax);
  };
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let at = 0; at < size * size; at += 1) {
    const colour = colourAt(at % size, Math.floor(at / size));
    if (colour) pixels.set([...colour, 255], at * 4);
  }
  return { width: size, height: size, pixels };
}

function rim(lit: number, { shine, bright, mid, dark }: WaxColours): Rgb {
  if (lit > 0.72) return shine;
  if (lit > 0.2) return bright;
  return lit > -0.45 ? mid : dark;
}
