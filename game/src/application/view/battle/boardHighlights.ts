import type { Point } from "../../../domain/battle/point";

/** The ground as the player looks it over: the cells free to walk on, and those closed to everyone. A cell somebody in sight stands on is neither. */
export interface GroundCells {
  readonly open: readonly Point[];
  readonly closed: readonly Point[];
}

/** The ground that those who know nothing of the player's fighters yet keep watch over: whoever steps on it is noticed. It stays the very same one until it changes. */
export interface WatchedCells {
  /** The cells they see. */
  readonly seen: readonly Point[];
  /** The cells they would only hear somebody on. */
  readonly heard: readonly Point[];
}

/** The ground that weapons of the player's reach: whoever stands on it can be struck by hand, or shot at. It stays the very same one until it changes. */
export type ReachedCells = Readonly<Record<Attack, ReachedGround>>;

/** The cells reached, and the circles that all of them lie in, by how far each fighter's weapons get at the most: the edge of the ground is as round as those. */
export interface ReachedGround {
  readonly cells: readonly Point[];
  readonly circles: readonly Circle[];
}

/** All that is no further from a spot over the ground than this, in metres. */
export interface Circle {
  readonly at: Point;
  readonly metres: number;
}

/** Where somebody told to go to a spot goes: over these spots, and what is left of the way from there, where it is too far for now. */
export interface WayShown {
  readonly to: Point;
  readonly route: readonly Point[];
  readonly beyond: readonly Point[];
  /** How many action points it takes to go there. */
  readonly points: number;
  /** The same as it is said, such as "2 points". */
  readonly cost: string;
  /** Whether they could still attack from there, such as "can still shoot", or, with no attack left, load what they have shot with; null for whoever can do neither as it is, as with both hands full. */
  readonly leaves: string | null;
}

/** How somebody is attacked: struck by hand, or shot at. */
export type Attack = "strike" | "shoot";

/** The cell a click where the player points would have to do with: they would go there, or attack whoever stands on it. */
export interface PointedCell {
  readonly at: Point;
  readonly does: "walk" | Attack;
}

/** Whether a click on this cell attacks whoever stands on it. */
export const isAttacked = ({ does }: PointedCell): boolean => does !== "walk";

/** What the board shows of its grid: its lines, while fighters go from cell to cell, and the cells it lights up. */
export interface BoardHighlights extends GroundCells {
  readonly hasLines: boolean;
  /** Where enemies in sight who know nothing of the player's fighters yet would notice one: those the player points at, or at whose ground, or all of them while the player looks the ground over. */
  readonly watched: WatchedCells;
  /** Where the one acting may walk. */
  readonly walks: readonly Point[];
  /** Those of these spots from where they could still attack: with a weapon that shoots, where they have one; or, with no attack left, load that again. */
  readonly ready: readonly Point[];
  /** On ground without cells one can see, how far the weapons reach of the one acting, from where a click where the player points would have them stop; or of those picked, while they walk about freely and the player looks the ground over or points at an enemy. */
  readonly reach: ReachedCells;
  /** Where the enemies stand whom it may strike, or whom somebody is to strike once their turn comes. */
  readonly targets: readonly Point[];
  /** On ground without cells one can see, the way the one acting would go for a click where the player points; none where it would send them nowhere. */
  readonly way: WayShown | null;
  /** Where the one acting stands, or is to stand by the time of what is ordered next. */
  readonly acting: Point | null;
  /** Where one of the player's who has what they came for gets away with it; nowhere while nobody has it. */
  readonly wayOut: readonly Point[];
  /** The cell the player points at, where a click would do something with it. */
  readonly pointed: PointedCell | null;
}

/** No ground shown: what the board lights up while the player isn't looking it over. */
export const NO_GROUND: GroundCells = { open: [], closed: [] };

/** No ground that anybody watches. */
export const UNWATCHED: WatchedCells = { seen: [], heard: [] };

/** No ground that anybody reaches. */
export const NOT_REACHED: ReachedCells = { strike: { cells: [], circles: [] }, shoot: { cells: [], circles: [] } };

/** Nothing lit at all, nor the grid's lines shown. */
export const NOTHING_LIT: BoardHighlights = { ...NO_GROUND, hasLines: false, watched: UNWATCHED, walks: [], ready: [], reach: NOT_REACHED, targets: [], way: null, acting: null, wayOut: [], pointed: null };
