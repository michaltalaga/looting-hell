import { meanRound } from "../../src/presentation/dom/map/drawn/ink.ts";
import type { Picture } from "../../src/presentation/picture.ts";

/** Where the two pictures differ by this much, of 255, in the mean of what lies up to so many points round, something is drawn. */
const DIFFERS = { by: 34, round: 5 } as const;
/** What is drawn is taken so many points larger than it is, and fades out over as many. */
const EDGE = 9;
/** How far round the bare sheet takes its tone from the map's own parchment, in points. */
const TONE = 60;

/**
 * A map's parchment as it was before anything was drawn on it: the stains and cracks of the empty sheet, in the tone that the map's own has round the
 * drawing, and see-through wherever nothing was drawn, as the map shows that itself.
 */
export function bareSheet(map: Picture, empty: Picture): Picture {
  const { width, height } = map;
  const drawn = largest(whereDrawn(map, empty), width, height);
  const alpha = softened(drawn, width, height);
  const pixels = new Uint8ClampedArray(map.pixels.length);
  // The parchment beside the drawing, from which each colour's tone is taken.
  const beside = alpha.map((share, at) => (share === 0 && map.pixels[at * 4 + 3] === 255 ? 1 : 0));
  for (const colour of [0, 1, 2]) {
    const own = toneOf(map, colour, beside);
    const other = meanRound(channel(empty, colour), width, height, TONE);
    for (let at = 0; at < alpha.length; at += 1) pixels[at * 4 + colour] = ((empty.pixels[at * 4 + colour] as number) * (own[at] as number)) / (other[at] as number);
  }
  for (let at = 0; at < alpha.length; at += 1) pixels[at * 4 + 3] = Math.min(255 * (alpha[at] as number), map.pixels[at * 4 + 3] as number);
  return { width, height, pixels };
}

function whereDrawn(map: Picture, empty: Picture): Uint8Array {
  const { width, height } = map;
  const made = new Uint8Array(width * height);
  for (const colour of [0, 1, 2]) {
    const [own, other] = [map, empty].map((picture) => meanRound(channel(picture, colour), width, height, DIFFERS.round)) as [Float32Array, Float32Array];
    for (let at = 0; at < made.length; at += 1) if (Math.abs((own[at] as number) - (other[at] as number)) > DIFFERS.by && map.pixels[at * 4 + 3] === 255) made[at] = 1;
  }
  return made;
}

const channel = ({ pixels }: Picture, colour: number): Float32Array => Float32Array.from({ length: pixels.length / 4 }, (_, at) => pixels[at * 4 + colour] as number);

/** The largest patch of what is marked, with the holes in it; stains that the two pictures have otherwise are left out. */
function largest(marked: Uint8Array, width: number, height: number): Uint8Array {
  let best: readonly number[] = [];
  for (const patch of patches(marked, 1, width, height)) if (patch.length > best.length) best = patch;
  const made = new Uint8Array(marked.length);
  for (const at of best) made[at] = 1;
  for (const hole of patches(made, 0, width, height)) if (!hole.some((at) => at % width === 0 || at % width === width - 1 || at < width || at >= width * (height - 1))) { for (const at of hole) made[at] = 1; }
  return made;
}

/** All patches of points that hold this value and lie side by side. */
function* patches(field: Uint8Array, value: number, width: number, height: number): Generator<readonly number[]> {
  const seen = new Uint8Array(field.length);
  for (let start = 0; start < field.length; start += 1) {
    if (seen[start] || field[start] !== value) continue;
    const patch = [start];
    seen[start] = 1;
    for (let next = 0; next < patch.length; next += 1) {
      const at = patch[next] as number;
      const x = at % width;
      for (const beside of [x > 0 ? at - 1 : at, x < width - 1 ? at + 1 : at, at - width, at + width]) {
        if (beside < 0 || beside >= width * height || seen[beside] || field[beside] !== value) continue;
        seen[beside] = 1;
        patch.push(beside);
      }
    }
    yield patch;
  }
}

/** A mark grown by its edge, over which it fades: 1 on what is marked, 0 beyond the edge. */
function softened(marked: Uint8Array, width: number, height: number): Float32Array {
  const grown = meanRound(Float32Array.from(marked), width, height, EDGE).map((share) => (share > 0 ? 1 : 0));
  return meanRound(grown, width, height, EDGE).map((share, at) => (marked[at] ? 1 : share < 0.02 ? 0 : share));
}

/** The mean of a colour near each point, of what is counted alone; far from all of that, of what is nearest. */
function toneOf(picture: Picture, colour: number, counted: Float32Array): Float32Array {
  const { width, height } = picture;
  let field: Float32Array = channel(picture, colour).map((value, at) => value * (counted[at] as number));
  let weight: Float32Array = counted.slice();
  const [sum, all] = [new Float32Array(field.length), new Float32Array(field.length)];
  // Wider and wider, each adding little beside the one before.
  for (const [step, far] of [TONE, TONE * 3, TONE * 8].entries()) {
    field = meanRound(field, width, height, far);
    weight = meanRound(weight, width, height, far);
    const less = 0.02 ** step;
    for (let at = 0; at < sum.length; at += 1) {
      [sum[at], all[at]] = [(sum[at] as number) + less * (field[at] as number), (all[at] as number) + less * (weight[at] as number)];
    }
  }
  return sum.map((value, at) => value / Math.max(1e-9, all[at] as number));
}
