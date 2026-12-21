import type { CampPlan, CampPlot } from "../../../../src/presentation/camp/campPlan.ts";
import { PLOT_DEPTH } from "../../../../src/presentation/camp/campPlan.ts";
import { clamp, luminance, pixelAt } from "../../uiKit/picture.ts";
import type { Picture } from "../../uiKit/picture.ts";
import { pictureOf } from "../campStep.ts";
import type { CampStep } from "../campStep.ts";

/** How far from its plot a painted oval is looked for, as shares of the plot's half-width: across, and up or down. */
const MOST_SHIFT = { across: 0.3, down: 0.15 } as const;
/** How much narrower or wider than its plot an oval may be painted (AI paints them wider, by about a fifth). */
const SIZES = { least: 0.8, most: 1.6 } as const;
/** How flat a painted oval may be, its depth over its width, round the plan's. */
const FLATNESS = { least: PLOT_DEPTH - 0.1, most: PLOT_DEPTH + 0.08 } as const;
/**
 * The first search's steps, as shares of the plot's half-width (place and size) and in flatness. Each
 * later search looks within a step of the best so far, at half the step: a few thousand ovals a plot in
 * all, which a slow machine still looks through in well under a second.
 */
const COARSE_STEP = { place: 0.05, size: 0.08, flatness: 0.06 } as const;
const FINER = 2;
const SEARCHES = 5;
/** Points looked at round an oval. */
const SAMPLES = 64;
/** The outline is looked for this many pixels either side of the oval, as AI's line wanders a little; the ground beside it this far out and in. */
const LINE_REACH = 2;
const BESIDE = 6;
/**
 * An oval counts as found when its outline is darker than the ground beside it by this much, on average
 * (on a scale of 0 to 1): Mad Meg's painted plots stood out by 0.2 or more, the ring of stones round her
 * fire by 0.1 and plain ground by about 0.06.
 */
const LEAST_CONTRAST = 0.14;

/** An oval on the picture, in pixels: its middle, its half-width, and its depth over its width. */
interface Oval {
  readonly x: number;
  readonly y: number;
  readonly across: number;
  readonly flatness: number;
}

/**
 * Where each of the plan's plots came out in the ground's painting: AI keeps the guide's ovals as
 * empty plots, but paints them a little moved and wider. Each plot is the dark-outlined oval found
 * near it, or stays as planned when none is.
 */
export function plotsAsPainted(painting: Picture, plan: CampPlan): CampPlot[] {
  const brightness = brightnessOf(painting);
  return plan.plots.map((plot) => {
    const planned: Oval = { x: plot.x * painting.width, y: plot.y * painting.height, across: (plot.width * painting.width) / 2, flatness: PLOT_DEPTH };
    const found = bestOval(brightness, planned);
    if (found.contrast < LEAST_CONTRAST) return plot;
    return { id: plot.id, x: clamp(found.oval.x / painting.width, 0, 1), y: clamp(found.oval.y / painting.height, 0, 1), width: clamp((found.oval.across * 2) / painting.width, 0, 1) };
  });
}

/** Moves the ground's plots to where they came out in its painting, so buildings stand on the ovals painted for them. */
export const FIND_PLOTS_STEP: CampStep = {
  id: "find-plots",
  run(work, say) {
    if (work.piece.kind !== "ground") return Promise.resolve(work);
    const { plan } = work.piece;
    const plots = plotsAsPainted(pictureOf(work), plan);
    const moved = plots.filter((plot, index) => plot !== plan.plots[index]).length;
    say(`Found ${moved} of ${plan.plots.length} plots in the painting`);
    return Promise.resolve({ ...work, piece: { kind: "ground", plan: { ...plan, plots } } });
  },
};

/** Each pixel's brightness, 0 to 1, by row. */
interface Brightness {
  readonly width: number;
  readonly height: number;
  readonly values: Float32Array;
}

function brightnessOf(picture: Picture): Brightness {
  const values = new Float32Array(picture.width * picture.height);
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) values[y * picture.width + x] = luminance(pixelAt(picture, x, y));
  }
  return { width: picture.width, height: picture.height, values };
}

/** The oval near the planned one whose outline stands out darkest from the ground beside it: a coarse search over the whole range, then finer ones round the best. */
function bestOval(brightness: Brightness, planned: Oval): { readonly oval: Oval; readonly contrast: number } {
  const unit = planned.across;
  let best = { oval: planned, contrast: outlineContrast(brightness, planned) };
  let range: Oval = { x: unit * MOST_SHIFT.across, y: unit * MOST_SHIFT.down, across: (unit * (SIZES.most - SIZES.least)) / 2, flatness: (FLATNESS.most - FLATNESS.least) / 2 };
  let step: Oval = { x: unit * COARSE_STEP.place, y: unit * COARSE_STEP.place, across: unit * COARSE_STEP.size, flatness: COARSE_STEP.flatness };
  let middle: Oval = { ...planned, across: (unit * (SIZES.most + SIZES.least)) / 2, flatness: (FLATNESS.most + FLATNESS.least) / 2 };
  for (let search = 0; search < SEARCHES; search += 1) {
    for (const oval of ovalsAround(middle, range, step)) {
      const contrast = outlineContrast(brightness, oval);
      if (contrast > best.contrast) best = { oval, contrast };
    }
    middle = best.oval;
    range = step;
    step = { x: step.x / FINER, y: step.y / FINER, across: step.across / FINER, flatness: step.flatness / FINER };
  }
  return best;
}

function* ovalsAround(middle: Oval, range: Oval, step: Oval): Generator<Oval> {
  for (const x of stepsAround(middle.x, range.x, step.x)) {
    for (const y of stepsAround(middle.y, range.y, step.y)) {
      for (const across of stepsAround(middle.across, range.across, step.across)) {
        for (const flatness of stepsAround(middle.flatness, range.flatness, step.flatness)) yield { x, y, across, flatness };
      }
    }
  }
}

function stepsAround(middle: number, range: number, step: number): number[] {
  const count = Math.floor(range / step + 1e-9);
  return Array.from({ length: count * 2 + 1 }, (_, index) => middle + (index - count) * step);
}

/**
 * How much darker the oval's outline is than the ground just inside and outside it, on average round it.
 * Each is the darkest pixel across a line's width, so the ground's grain weighs the same on all three;
 * a part of the oval off the picture stands out from nothing.
 */
function outlineContrast(brightness: Brightness, oval: Oval): number {
  let total = 0;
  for (let sample = 0; sample < SAMPLES; sample += 1) {
    const angle = (sample / SAMPLES) * 2 * Math.PI;
    const [outX, outY] = [Math.cos(angle), Math.sin(angle)];
    const [x, y] = [oval.x + oval.across * outX, oval.y + oval.across * oval.flatness * outY];
    const inside = darkestAcross(brightness, x - BESIDE * outX, y - BESIDE * outY, outX, outY);
    const line = darkestAcross(brightness, x, y, outX, outY);
    const outside = darkestAcross(brightness, x + BESIDE * outX, y + BESIDE * outY, outX, outY);
    if (inside !== null && line !== null && outside !== null) total += (inside + outside) / 2 - line;
  }
  return total / SAMPLES;
}

/** The darkest pixel across a line's width at a point, along the way out; null where any of it is off the picture. */
function darkestAcross(brightness: Brightness, x: number, y: number, outX: number, outY: number): number | null {
  let darkest = Number.POSITIVE_INFINITY;
  for (let reach = -LINE_REACH; reach <= LINE_REACH; reach += 1) {
    const value = brightnessAt(brightness, x + reach * outX, y + reach * outY);
    if (value === null) return null;
    darkest = Math.min(darkest, value);
  }
  return darkest;
}

/** A pixel's brightness, or null off the picture. */
function brightnessAt(brightness: Brightness, x: number, y: number): number | null {
  const [column, row] = [Math.round(x), Math.round(y)];
  if (column < 0 || row < 0 || column >= brightness.width || row >= brightness.height) return null;
  return brightness.values[row * brightness.width + column] ?? null;
}
