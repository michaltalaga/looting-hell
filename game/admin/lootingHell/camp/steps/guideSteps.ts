import type { CampLayout } from "../../../../src/presentation/camp/campPlan.ts";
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
 * horizon and the fire's ring. Buildings' plots aren't drawn: the game places buildings on the ground
 * as it lays the camp out, so one painting serves whichever buildings stand on it.
 */
export function groundGuide(layout: CampLayout, size: { readonly width: number; readonly height: number } = GROUND_SIZE): Picture {
  const fireAcross = (FIRE_RING * size.width) / 2;
  const fire: Ellipse = { x: layout.fire.x * size.width, y: layout.fire.y * size.height, across: fireAcross, down: fireAcross * PLOT_DEPTH * 2 };
  const horizon = layout.horizon * size.height;
  return drawn(size.width, size.height, (x, y) => (Math.abs(y - horizon) < LINE / 2 || onOutline(fire, x, y) ? BLACK : WHITE));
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

/** Starts a piece from its guide: the ground's layout, or a building's plain white. */
export const GUIDE_STEP: CampStep = {
  id: "guide",
  run: (work) => Promise.resolve({ ...work, picture: work.piece.kind === "ground" ? groundGuide(work.piece.layout) : buildingGuide() }),
};
