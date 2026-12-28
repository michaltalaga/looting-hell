import { difference, groundOf } from "../ground.ts";
import { normalOf, withNormal } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { cropped, mapped, pixelAt } from "../picture.ts";
import type { Box, Picture, Rgba } from "../picture.ts";
import { isLaidRound } from "../uiComponents.ts";

/** Where less than this share of the picture's edge is one colour, there is no plain ground to cut the piece out of. */
const PLAIN_GROUND = 0.9;
/**
 * A channel this far from the ground's is still the ground when the piece is cut out. Closer than what counts
 * as ground elsewhere: a nail's shadow at the edge of a sheet is nearly as black as the ground, and is the sheet's.
 */
const GRAIN = 6;
/** On a pale ground, a colour at least this light with its channels this close together is the shadow the piece throws on it. */
const SHADOW_LIGHTEST = 105;
const SHADOW_COLOURLESS = 13;
/** Pixels taken off all round the piece, where the ground shines through. */
const RIM = 2;

/**
 * Cuts the piece out of AI's drawing along its own outline, however torn: the ground is what is joined to
 * the picture's edge and looks like it, and of the rest the largest thing is the piece. A drawing with no
 * plain ground around the piece is kept whole. What is laid round things has a hole in its middle, where the ground is cut out too.
 */
export const CUT_OUT_STEP: PieceStep = {
  id: "cut-out",
  async run(work, say) {
    const piece = cutOut(normalOf(work), isLaidRound(work.component));
    if (!piece) {
      say("Found no plain ground around the piece: keeping the whole drawing.");
      return work;
    }
    return withNormal(work, piece);
  },
};

/** The piece alone, cropped to it, everything round it clear, and its middle where it `hasHole`; null where the drawing has no plain ground or nothing on it. */
export function cutOut(picture: Picture, hasHole = false): Picture | null {
  const ground = groundOf(picture);
  if (ground.evenness < PLAIN_GROUND) return null;
  const mask = largest(opposite(joinedToEdge(groundMask(picture, ground.colour), hasHole)));
  for (let ring = 0; ring < RIM; ring += 1) shrink(mask);
  const box = boxOf(mask);
  if (!box) return null;
  const covered = (x: number, y: number) => (x < 0 || y < 0 || x >= mask.width || y >= mask.height ? 0 : (mask.on[y * mask.width + x] ?? 0));
  const soft = mapped(picture, ([r, g, b], x, y) => [r, g, b, covered(x, y) === 0 ? 0 : 255 * averageAround(covered, x, y)]);
  return cropped(soft, box);
}

/** Which pixels of a picture are on (1) or off (0), row by row. */
interface Mask {
  readonly width: number;
  readonly height: number;
  readonly on: Uint8Array;
}

function groundMask(picture: Picture, ground: Rgba): Mask {
  const isPale = Math.min(ground[0], ground[1], ground[2]) > SHADOW_LIGHTEST;
  const isShadow = ([r, g, b]: Rgba) => isPale && Math.min(r, g, b) > SHADOW_LIGHTEST && Math.max(r, g, b) - Math.min(r, g, b) < SHADOW_COLOURLESS;
  const on = Uint8Array.from({ length: picture.width * picture.height }, (_, index) => {
    const colour = pixelAt(picture, index % picture.width, Math.floor(index / picture.width));
    return difference(colour, ground) < GRAIN || isShadow(colour) ? 1 : 0;
  });
  return { width: picture.width, height: picture.height, on };
}

function opposite({ width, height, on }: Mask): Mask {
  return { width, height, on: on.map((value) => 1 - value) };
}

/** What of the mask is joined to the picture's edge, or to its middle too. */
function joinedToEdge(mask: Mask, orMiddle: boolean): Mask {
  const { width, height } = mask;
  const edge = Array.from({ length: width * height }, (_, index) => index).filter((index) => index % width === 0 || index % width === width - 1 || index < width || index >= width * (height - 1));
  const on = new Uint8Array(width * height);
  const middle = Math.floor(height / 2) * width + Math.floor(width / 2);
  spread(mask, orMiddle ? [...edge, middle] : edge, on);
  return { width, height, on };
}

/** The largest thing in the mask, without the specks beside it. */
function largest(mask: Mask): Mask {
  const { width, height } = mask;
  const seen = new Uint8Array(width * height);
  let best: readonly number[] = [];
  for (let index = 0; index < seen.length; index += 1) {
    const thing = spread(mask, [index], seen);
    if (thing.length > best.length) best = thing;
  }
  const on = new Uint8Array(width * height);
  for (const index of best) on[index] = 1;
  return { width, height, on };
}

/** Marks every pixel of the mask joined to those it starts from, side by side, and gives those it marked. */
function spread({ width, height, on }: Mask, from: readonly number[], marked: Uint8Array): readonly number[] {
  const found: number[] = [];
  const reach = (index: number) => {
    if (on[index] !== 1 || marked[index] === 1) return;
    marked[index] = 1;
    found.push(index);
  };
  for (const index of from) reach(index);
  for (let at = 0; at < found.length; at += 1) {
    const index = found[at] ?? 0;
    if (index % width > 0) reach(index - 1);
    if (index % width < width - 1) reach(index + 1);
    if (index >= width) reach(index - width);
    if (index < width * (height - 1)) reach(index + width);
  }
  return found;
}

/** Takes one pixel off all round what the mask holds. */
function shrink({ width, height, on }: Mask): void {
  const before = on.slice();
  const isOff = (x: number, y: number) => x < 0 || y < 0 || x >= width || y >= height || before[y * width + x] === 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) if (isOff(x - 1, y) || isOff(x + 1, y) || isOff(x, y - 1) || isOff(x, y + 1)) on[y * width + x] = 0;
  }
}

function boxOf({ width, height, on }: Mask): Box | null {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (on[y * width + x] === 0) continue;
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
    }
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** The average of a pixel and its eight neighbours, which gives a cut edge a soft step. */
function averageAround(value: (x: number, y: number) => number, x: number, y: number): number {
  let sum = 0;
  for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) sum += value(x + dx, y + dy);
  return sum / 9;
}
