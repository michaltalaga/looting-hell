import { withEveryPicture } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { drawn, pixelAt } from "../picture.ts";
import type { Picture } from "../picture.ts";

/** The shadow a piece throws on the screen behind it, in pixels: how soft it is and how far down it falls, and how dark, 0 to 1. */
const SOFTNESS = 14;
const FALL = 10;
const DARKNESS = 0.6;
/** Passes of a plain average that make a soft, round blur. */
const PASSES = 3;
/** The room a shadow needs round the piece on every side. */
export const SHADOW_ROOM = SOFTNESS + FALL;

/**
 * Lays each look on a shadow of its own outline, in a margin round it. Drawn once here rather than by the
 * browser: a page would work a torn outline's shadow out again whenever something on the piece changes.
 */
export const SHADOW_STEP: PieceStep = {
  id: "shadow",
  async run(work) {
    return { ...withEveryPicture(work, onShadow), margin: work.margin + SHADOW_ROOM };
  },
};

function onShadow(piece: Picture): Picture {
  const width = piece.width + 2 * SHADOW_ROOM;
  const height = piece.height + 2 * SHADOW_ROOM;
  const alphaAt = (x: number, y: number) => (x < 0 || y < 0 || x >= piece.width || y >= piece.height ? 0 : pixelAt(piece, x, y)[3]);
  const outline = Float32Array.from({ length: width * height }, (_, index) => alphaAt((index % width) - SHADOW_ROOM, Math.floor(index / width) - SHADOW_ROOM - FALL));
  const shadow = blurred(outline, width, height);
  return drawn(width, height, (x, y) => {
    const [px, py] = [x - SHADOW_ROOM, y - SHADOW_ROOM];
    const over = alphaAt(px, py) / 255;
    const under = ((shadow[y * width + x] ?? 0) / 255) * DARKNESS * (1 - over);
    const alpha = over + under;
    if (alpha === 0) return [0, 0, 0, 0];
    const [r, g, b] = over === 0 ? [0, 0, 0] : pixelAt(piece, px, py);
    return [(r * over) / alpha, (g * over) / alpha, (b * over) / alpha, alpha * 255];
  });
}

/** The values averaged with those around them, a few times over, no further than the softness altogether. */
function blurred(values: Float32Array, width: number, height: number): Float32Array {
  const radius = Math.floor(SOFTNESS / PASSES);
  let shade = values;
  for (let pass = 0; pass < PASSES; pass += 1) shade = averagedAlong(averagedAlong(shade, width, height, 1, radius), width, height, width, radius);
  return shade;
}

/** Each value averaged with those up to the radius before and after it: along its row for a step of 1, down its column for a step of a row. */
function averagedAlong(values: Float32Array, width: number, height: number, step: number, radius: number): Float32Array {
  const [length, lines, lineStep] = step === 1 ? [width, height, width] : [height, width, 1];
  const out = new Float32Array(values.length);
  for (let line = 0; line < lines; line += 1) {
    const at = (along: number) => (along < 0 || along >= length ? 0 : (values[line * lineStep + along * step] ?? 0));
    let sum = 0;
    for (let along = -radius; along <= radius; along += 1) sum += at(along);
    for (let along = 0; along < length; along += 1) {
      out[line * lineStep + along * step] = sum / (2 * radius + 1);
      sum += at(along + radius + 1) - at(along - radius);
    }
  }
  return out;
}
