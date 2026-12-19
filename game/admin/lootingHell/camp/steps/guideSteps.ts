import type { CampPlan } from "../../../../src/presentation/camp/campPlan.ts";
import { PLOT_DEPTH } from "../../../../src/presentation/camp/campPlan.ts";
import { drawn } from "../../uiKit/picture.ts";
import type { Picture, Rgba } from "../../uiKit/picture.ts";
import type { CampStep } from "../campStep.ts";

/**
 * The ground's picture: wide as a screen, each side a multiple of 32 as the picture model needs, and
 * about a million pixels, as the model paints at its usual speed (1792 by 1024 took about four times as long).
 */
export const GROUND_SIZE = { width: 1344, height: 768 } as const;
/** A building's picture, square. */
export const BUILDING_SIZE = { width: 1024, height: 1024 } as const;
/** The fire's ring of stones, as wide as this share of the ground's picture. */
const FIRE_RING = 0.05;
/** How thick the sketch's lines are, in pixels. */
const LINE = 5;
const WHITE: Rgba = [255, 255, 255, 255];
const BLACK: Rgba = [0, 0, 0, 255];

/** An ellipse in pixels: its middle and its half-widths across and down. */
interface Ellipse {
  readonly x: number;
  readonly y: number;
  readonly across: number;
  readonly down: number;
}

/**
 * The ground's layout as a black line sketch on white, which the picture model paints over: the
 * horizon, an oval for each building's plot, where the building will stand later, and the fire's ring.
 */
export function groundGuide(plan: CampPlan, size: { readonly width: number; readonly height: number } = GROUND_SIZE): Picture {
  const plots = plan.plots.map((plot): Ellipse => {
    const across = (plot.width * size.width) / 2;
    return { x: plot.x * size.width, y: plot.y * size.height, across, down: across * PLOT_DEPTH };
  });
  const fireAcross = (FIRE_RING * size.width) / 2;
  const rings = [...plots, { x: plan.fire.x * size.width, y: plan.fire.y * size.height, across: fireAcross, down: fireAcross * PLOT_DEPTH * 2 }];
  const horizon = plan.horizon * size.height;
  return drawn(size.width, size.height, (x, y) => (Math.abs(y - horizon) < LINE / 2 || rings.some((ring) => onOutline(ring, x, y)) ? BLACK : WHITE));
}

/**
 * A building's guide: a plain white square. A plot drawn on it came back painted as a patch of ground, and a
 * building is painted with none, to stand on any camp's ground.
 */
export function buildingGuide(size: { readonly width: number; readonly height: number } = BUILDING_SIZE): Picture {
  return drawn(size.width, size.height, () => WHITE);
}

function onOutline(ellipse: Ellipse, x: number, y: number): boolean {
  const reach = Math.hypot((x - ellipse.x) / ellipse.across, (y - ellipse.y) / ellipse.down);
  return Math.abs(reach - 1) * Math.min(ellipse.across, ellipse.down) < LINE / 2;
}

/** Starts a piece from its guide: the ground's plan, or a building's plot. */
export const GUIDE_STEP: CampStep = {
  id: "guide",
  run: (work) => Promise.resolve({ ...work, picture: work.piece.kind === "ground" ? groundGuide(work.piece.plan) : buildingGuide() }),
};
