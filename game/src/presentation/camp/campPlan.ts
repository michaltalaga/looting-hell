/** A point on the camp's picture, as shares of its width (x) and height (y) from its top left corner. */
export interface ScenePoint {
  readonly x: number;
  readonly y: number;
}

/** Where one building stands: the middle of its plot of ground, and how wide the plot is, as a share of the picture's width. */
export interface CampPlot extends ScenePoint {
  /** The building's id. */
  readonly id: string;
  readonly width: number;
}

/** What a camp's ground is painted over, whichever buildings stand on it: the picture's shape, its horizon and its fire. */
export interface CampLayout {
  /** The picture's shape, its width over its height. */
  readonly aspect: number;
  /** Where the far edge of the ground meets the sky, as a share of the picture's height. */
  readonly horizon: number;
  readonly fire: ScenePoint;
}

/**
 * A camp's ground plan, the same for its painted picture and its 3D scene: its layout, each building's
 * plot, and where the band stands round the fire. The painted ground knows nothing of the plots, so
 * buildings are placed on it as the game lays them out.
 */
export interface CampPlan extends CampLayout {
  readonly plots: readonly CampPlot[];
}

/** A plan's layout alone, without its plots. */
export function layoutOf(plan: CampLayout): CampLayout {
  return { aspect: plan.aspect, horizon: plan.horizon, fire: { x: plan.fire.x, y: plan.fire.y } };
}

/** The piece of a camp's art that is its ground, beside one per building, by the building's id. */
export const GROUND_PIECE = "camp-ground";

/** Lays out a camp: its buildings' plots, and where its fighters stand. Another warband's camp may be laid out by another. */
export interface CampPlanner {
  plan(buildingIds: readonly string[]): CampPlan;
  /** Where each of so many fighters stands round the plan's fire, nearest the fire first. */
  bandPlaces(plan: CampPlan, count: number): readonly ScenePoint[];
}

/** How tall a standing fighter is drawn, as a share of the picture's height. */
export const FIGURE_HEIGHT = 0.13;

/** A plot's depth on the picture, as a share of its width: the ground is seen from above at a slant. */
export const PLOT_DEPTH = 0.38;

/** The shape of the camp's picture: a wide screen's. */
const ASPECT = 1344 / 768;
const HORIZON = 0.2;
const FIRE: ScenePoint = { x: 0.5, y: 0.6 };
/** The ring the buildings stand on round the fire, as shares of the picture's width and height. */
const RING = { across: 0.37, deep: 0.27 } as const;
/** The buildings take the back and sides of the ring, from front left round to front right, leaving its front to the band. */
const RING_FROM_DEGREES = 195;
const RING_TO_DEGREES = -15;
/** A plot in the front of the picture is this wide, and one further back narrower, as far things look smaller. */
const FRONT_PLOT_WIDTH = 0.155;
const NEAREST_Y = 0.66;
const SHRINK_PER_DEPTH = 0.75;
/** The band stands in rows of an arc before the fire, each row a step nearer the viewer. */
const BAND_ROW = { first: 0.1, step: 0.08, perRow: 6, spread: 0.065, gap: 0.05, curve: 0.25 } as const;

/** The plot width at a height on the picture: narrower further back. */
export function plotWidthAt(y: number): number {
  return FRONT_PLOT_WIDTH * (1 - SHRINK_PER_DEPTH * (NEAREST_Y - y));
}

/**
 * The camp as a horseshoe of buildings round the fire, opening towards the viewer, with the band
 * standing in rows before the fire. One building alone stands behind the fire.
 */
export const HORSESHOE_PLANNER: CampPlanner = {
  plan: (buildingIds) => ({
    aspect: ASPECT,
    horizon: HORIZON,
    plots: buildingIds.map((id, index) => {
      const degrees = buildingIds.length === 1 ? 90 : RING_FROM_DEGREES - (index * (RING_FROM_DEGREES - RING_TO_DEGREES)) / (buildingIds.length - 1);
      const angle = (degrees * Math.PI) / 180;
      const y = FIRE.y - RING.deep * Math.sin(angle);
      return { id, x: FIRE.x + RING.across * Math.cos(angle), y, width: plotWidthAt(y) };
    }),
    fire: FIRE,
  }),
  bandPlaces: (plan, count) => Array.from({ length: count }, (_, index) => bandPlace(plan.fire, index)),
};

/** The nth fighter's place: rows of an arc before the fire, alternating left and right of the middle, leaving the fire in view. */
function bandPlace(fire: ScenePoint, index: number): ScenePoint {
  const row = Math.floor(index / BAND_ROW.perRow);
  const inRow = index % BAND_ROW.perRow;
  const side = inRow % 2 === 0 ? -1 : 1;
  const step = Math.floor(inRow / 2);
  const offset = side * (BAND_ROW.gap + step * BAND_ROW.spread + (row % 2) * (BAND_ROW.spread / 2));
  return { x: fire.x + offset, y: fire.y + BAND_ROW.first + row * BAND_ROW.step + Math.abs(offset) * BAND_ROW.curve };
}
