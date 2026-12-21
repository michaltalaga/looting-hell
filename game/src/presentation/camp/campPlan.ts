/** A point on the camp's picture, as shares of its width (x) and height (y) from its top left corner. */
export interface ScenePoint {
  readonly x: number;
  readonly y: number;
}

/** Where a thing stands on the camp's ground: the middle of its foot, and how wide it is, as a share of the picture's width. */
export interface CampSpot extends ScenePoint {
  readonly width: number;
}

/** Where one building stands: its plot of ground. */
export interface CampPlot extends CampSpot {
  /** The building's id. */
  readonly id: string;
}

/** What a camp's ground is painted over, whatever stands on it: the picture's shape and its horizon. */
export interface CampLayout {
  /** The picture's shape, its width over its height. */
  readonly aspect: number;
  /** Where the far edge of the ground meets the sky, as a share of the picture's height. */
  readonly horizon: number;
}

/**
 * A camp's ground plan, the same for its painted picture and its 3D scene: its layout, the fire, each
 * building's plot, the spots its clutter lies on, and where the band stands round the fire. The painted
 * ground is bare, so everything is placed on it as the game lays the camp out.
 */
export interface CampPlan extends CampLayout {
  readonly fire: CampSpot;
  readonly plots: readonly CampPlot[];
  /** Where the things lying about the camp (carts, barrels) stand, outside the ring of buildings and the band's place. */
  readonly clutterSpots: readonly CampSpot[];
}

/** A plan's layout alone: what its ground is painted over. */
export function layoutOf(plan: CampLayout): CampLayout {
  return { aspect: plan.aspect, horizon: plan.horizon };
}

/** The piece of a camp's art that is its ground, beside one per building, by the building's id. */
export const GROUND_PIECE = "camp-ground";
/** The piece of a camp's art that is its campfire. */
export const FIRE_PIECE = "camp-fire";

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
/** The fire, a little wider than a fighter. */
const FIRE: CampSpot = { x: 0.5, y: 0.6, width: 0.11 };
/** The ring the buildings stand on round the fire, as shares of the picture's width and height. */
const RING = { across: 0.37, deep: 0.27 } as const;
/** The buildings take the back and sides of the ring, from front left round to front right, leaving its front to the band. */
const RING_FROM_DEGREES = 195;
const RING_TO_DEGREES = -15;
/** A plot in the front of the picture is this wide, and one further back narrower, as far things look smaller. */
const FRONT_PLOT_WIDTH = 0.155;
const NEAREST_Y = 0.66;
const SHRINK_PER_DEPTH = 0.75;
/**
 * Clutter lies in the gaps between buildings on the sides of the ring, a little further out than they
 * stand, and in the picture's front corners, clear of the buttons along its bottom. A gap at the back
 * would put it at the horizon, where the painted ground often ends.
 */
const CLUTTER_OUT = 1.18;
/** A gap holds clutter only this far behind the fire, as a share of the ring's depth: the sides, not the back. */
const CLUTTER_BACKMOST = 0.5;
const FRONT_CLUTTER: readonly ScenePoint[] = [
  { x: 0.06, y: 0.84 },
  { x: 0.94, y: 0.84 },
  { x: 0.2, y: 0.88 },
  { x: 0.8, y: 0.88 },
];
/** A thing of clutter is drawn as wide as this share of a plot where it lies. */
const CLUTTER_WIDTH = 0.5;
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
  plan: (buildingIds) => {
    const degrees = buildingIds.map((_, index) => (buildingIds.length === 1 ? 90 : RING_FROM_DEGREES - (index * (RING_FROM_DEGREES - RING_TO_DEGREES)) / (buildingIds.length - 1)));
    const gaps = degrees.slice(1).map((after, index) => ((degrees[index] ?? after) + after) / 2);
    return {
      aspect: ASPECT,
      horizon: HORIZON,
      plots: buildingIds.map((id, index) => ({ id, ...ringSpot(degrees[index] ?? 0, 1) })),
      // Round the fire from the left through the front to the right, so things handed out in turn differ from their neighbours.
      clutterSpots: [...gaps.map((gap) => ringSpot(gap, CLUTTER_OUT)).filter((spot) => spot.y >= FIRE.y - RING.deep * CLUTTER_BACKMOST), ...FRONT_CLUTTER]
        .map((spot) => ({ x: spot.x, y: spot.y, width: plotWidthAt(spot.y) * CLUTTER_WIDTH }))
        .sort((one, other) => bearingOf(one) - bearingOf(other)),
      fire: FIRE,
    };
  },
  bandPlaces: (plan, count) => Array.from({ length: count }, (_, index) => bandPlace(plan.fire, index)),
};

/** Which way a point lies from the fire: 0 straight in front, negative to the left, positive to the right. */
export function bearingOf(point: ScenePoint): number {
  return Math.atan2(point.x - FIRE.x, point.y - FIRE.y);
}

/** A spot on the ring round the fire, at an angle in degrees from the fire's right, so far out as a share of the ring, as wide as a plot there. */
function ringSpot(degrees: number, out: number): CampSpot {
  const angle = (degrees * Math.PI) / 180;
  const y = FIRE.y - RING.deep * out * Math.sin(angle);
  return { x: FIRE.x + RING.across * out * Math.cos(angle), y, width: plotWidthAt(y) };
}

/** The nth fighter's place: rows of an arc before the fire, alternating left and right of the middle, leaving the fire in view. */
function bandPlace(fire: ScenePoint, index: number): ScenePoint {
  const row = Math.floor(index / BAND_ROW.perRow);
  const inRow = index % BAND_ROW.perRow;
  const side = inRow % 2 === 0 ? -1 : 1;
  const step = Math.floor(inRow / 2);
  const offset = side * (BAND_ROW.gap + step * BAND_ROW.spread + (row % 2) * (BAND_ROW.spread / 2));
  return { x: fire.x + offset, y: fire.y + BAND_ROW.first + row * BAND_ROW.step + Math.abs(offset) * BAND_ROW.curve };
}
