import { PLOT_DEPTH } from "../../../../src/presentation/camp/campPlan.ts";
import { blankPicture, clamp, cropped, pixelAt, resized } from "../../uiKit/picture.ts";
import type { Box, Picture } from "../../uiKit/picture.ts";
import { distance, groundColour } from "../../uiKit/steps/findStep.ts";
import { pictureOf } from "../campStep.ts";
import type { CampStep } from "../campStep.ts";

/** How far a pixel's colour may be from the plain ground's (in RGB, 0 to about 441) and still be ground. */
const GROUND_TOLERANCE = 40;
/** Over this much further, an edge pixel fades from see-through to solid, so the outline is soft. */
const EDGE_FADE = 60;
/** Specks apart from the building smaller than this share of it are dropped. */
const SPECK_SHARE = 0.02;
/** Room kept round the building when it is cut to size, in pixels. */
const MARGIN = 4;
/** The widest a building's picture is kept, in pixels: about twice as wide as it is drawn on a large screen. */
export const MOST_WIDTH = 640;
/**
 * The foot's middle is the middle of the building's base: its lowest band, as deep as this share of its
 * width, about where its walls meet the ground. Its lowest point alone is a front corner, off to one side.
 */
const BASE_DEPTH = PLOT_DEPTH / 2;
/**
 * The picture's edge, as a share of its shorter side: AI sometimes draws a frame round the picture,
 * so the ground is found from anywhere along the edge, inside a frame too, and a part lying wholly
 * along the edge (the frame) is dropped.
 */
const EDGE_BAND = 0.04;

const CHANNELS = 4;
const OPAQUE = 255;
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** A building cut out of its plain ground: see-through around it, cut to its size, and where its foot stands in it. */
export interface CutOut {
  readonly picture: Picture;
  readonly foot: { readonly x: number; readonly y: number };
}

/**
 * Cuts a painted building out of the plain ground around it: the ground reached from the picture's edge
 * becomes see-through, specks apart from the building and a frame round the picture are dropped, and
 * the picture is cut to the building and kept no wider than the game needs. Its foot is the middle of
 * its base, at its bottom.
 */
export function cutOut(painted: Picture): CutOut {
  const edge = Math.max(1, Math.round(Math.min(painted.width, painted.height) * EDGE_BAND));
  const ground = groundColour(painted, edge);
  const far = (x: number, y: number) => distance(pixelAt(painted, x, y), ground);
  const outside = reachedFromEdge(painted, edge, (x, y) => far(x, y) <= GROUND_TOLERANCE);
  const kept = largestParts(painted, outside, edge);
  const out = blankPicture(painted.width, painted.height);
  for (let y = 0; y < painted.height; y += 1) {
    for (let x = 0; x < painted.width; x += 1) {
      const index = y * painted.width + x;
      if (!kept[index]) continue;
      const alpha = touches(painted, outside, x, y) ? clamp((far(x, y) - GROUND_TOLERANCE) / EDGE_FADE, 0, 1) * OPAQUE : OPAQUE;
      const [r, g, b] = pixelAt(painted, x, y);
      out.pixels.set([r, g, b, alpha], index * CHANNELS);
    }
  }
  const box = boxOf(painted, kept);
  if (!box) throw new Error("Found nothing but plain ground in the painting");
  const cut = cropped(out, box);
  const scale = Math.min(1, MOST_WIDTH / cut.width);
  const picture = scale < 1 ? resized(cut, Math.round(cut.width * scale), Math.round(cut.height * scale)) : cut;
  return { picture, foot: footOf(cut) };
}

/** Cuts the building out of its plain ground, and finds its foot. */
export const CUT_OUT_STEP: CampStep = {
  id: "cut-out",
  run(work) {
    const { picture, foot } = cutOut(pictureOf(work));
    return Promise.resolve({ ...work, picture, foot });
  },
};

/** Which pixels are ground joined to the picture's edge, as wide as given, by more ground. */
function reachedFromEdge(picture: Picture, edge: number, isGround: (x: number, y: number) => boolean): Uint8Array {
  const { width, height } = picture;
  const reached = new Uint8Array(width * height);
  const queue: number[] = [];
  const visit = (x: number, y: number) => {
    const index = y * width + x;
    if (reached[index] || !isGround(x, y)) return;
    reached[index] = 1;
    queue.push(index);
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) if (isNearEdge(picture, edge, x, y)) visit(x, y);
  }
  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head] ?? 0;
    const [x, y] = [index % width, Math.floor(index / width)];
    for (const [dx, dy] of NEIGHBOURS) if (x + dx >= 0 && y + dy >= 0 && x + dx < width && y + dy < height) visit(x + dx, y + dy);
  }
  return reached;
}

function isNearEdge(picture: Picture, edge: number, x: number, y: number): boolean {
  return x < edge || y < edge || x >= picture.width - edge || y >= picture.height - edge;
}

/** The pixels of the building: the parts not outside, but for specks much smaller than the largest and parts lying wholly along the edge. */
function largestParts(picture: Picture, outside: Uint8Array, edge: number): Uint8Array {
  const { width, height } = picture;
  const part = new Int32Array(width * height).fill(-1);
  const sizes: number[] = [];
  const inward: boolean[] = [];
  for (let start = 0; start < part.length; start += 1) {
    if (outside[start] || part[start] !== -1) continue;
    const label = sizes.length;
    const queue = [start];
    part[start] = label;
    let reachesIn = false;
    for (let head = 0; head < queue.length; head += 1) {
      const index = queue[head] ?? 0;
      const [x, y] = [index % width, Math.floor(index / width)];
      reachesIn ||= !isNearEdge(picture, edge, x, y);
      for (const [dx, dy] of NEIGHBOURS) {
        const [nx, ny] = [x + dx, y + dy];
        const next = ny * width + nx;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || outside[next] || part[next] !== -1) continue;
        part[next] = label;
        queue.push(next);
      }
    }
    sizes.push(reachesIn ? queue.length : 0);
    inward.push(reachesIn);
  }
  const smallest = Math.max(...sizes, 0) * SPECK_SHARE;
  return Uint8Array.from(part, (label) => (label >= 0 && inward[label] && (sizes[label] ?? 0) >= smallest ? 1 : 0));
}

function touches(picture: Picture, outside: Uint8Array, x: number, y: number): boolean {
  return NEIGHBOURS.some(([dx, dy]) => {
    const [nx, ny] = [x + dx, y + dy];
    return nx >= 0 && ny >= 0 && nx < picture.width && ny < picture.height && outside[ny * picture.width + nx] === 1;
  });
}

function boxOf(picture: Picture, kept: Uint8Array): Box | null {
  let [left, top, right, bottom] = [picture.width, picture.height, -1, -1];
  kept.forEach((on, index) => {
    if (!on) return;
    const [x, y] = [index % picture.width, Math.floor(index / picture.width)];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
  });
  if (right < 0) return null;
  const [x, y] = [Math.max(0, left - MARGIN), Math.max(0, top - MARGIN)];
  return { x, y, width: Math.min(picture.width, right + MARGIN + 1) - x, height: Math.min(picture.height, bottom + MARGIN + 1) - y };
}

/** The middle of the building's base, and its bottom, as shares of the picture. */
function footOf(picture: Picture): { readonly x: number; readonly y: number } {
  const band = Math.max(1, Math.round(picture.width * BASE_DEPTH));
  let [sum, count, lowest] = [0, 0, 0];
  for (let y = picture.height - 1; y >= 0; y -= 1) {
    for (let x = 0; x < picture.width; x += 1) {
      if (pixelAt(picture, x, y)[3] === 0) continue;
      lowest = Math.max(lowest, y);
      if (y > lowest - band) [sum, count] = [sum + x, count + 1];
    }
  }
  return { x: count > 0 ? sum / count / picture.width : 0.5, y: (lowest + 1) / picture.height };
}
