import type { WatchedGround } from "../../../domain/battle/noticing";
import type { Point } from "../../../domain/battle/point";
import type { Aim, Going } from "./fighterMoves";

/** The ground as the player looks it over: the cells free to walk on, and those closed to everyone. A cell somebody in sight stands on is neither. */
export interface GroundCells {
  readonly open: readonly Point[];
  readonly closed: readonly Point[];
}

/** No ground shown: what the board lights up while the player isn't looking it over. */
export const NO_GROUND: GroundCells = { open: [], closed: [] };

/** No ground that anybody watches. */
export const UNWATCHED: WatchedGround = { seen: [], heard: [] };

/** Nothing lit at all, nor the grid's lines shown. */
export const NOTHING_LIT: TacticalHighlights = { ...NO_GROUND, hasLines: false, watched: UNWATCHED, walks: [], targets: [], aims: [], way: null, acting: null, wayOut: [], pointed: null };

/** How somebody is attacked: struck by hand, or shot at. */
export type Attack = "strike" | "shoot";

/** The cell a click where the player points would have to do with: they would go there, or attack whoever stands on it. */
export interface PointedCell {
  readonly at: Point;
  readonly does: "walk" | Attack;
}

/** Whether a click on this cell attacks whoever stands on it. */
export const isAttacked = ({ does }: PointedCell): boolean => does !== "walk";

/** What the board shows of its grid: its lines, while fighters go from cell to cell, and the cells it lights up: where the one acting may walk, and the enemies it may strike, or somebody is to strike once their turn comes, and the one the player points at; and under those, the ground that guards in sight watch, or all of it while the player looks it over. */
export interface TacticalHighlights extends GroundCells {
  readonly hasLines: boolean;
  /** Where those in sight who know nothing of the player's fighters yet would notice one. */
  readonly watched: WatchedGround;
  readonly walks: readonly Point[];
  readonly targets: readonly Point[];
  readonly aims: readonly Aim[];
  /** On ground without cells one can see, the way the one acting would go for a click where the player points; none where it would send them nowhere. */
  readonly way: Going | null;
  /** Where the one acting stands, or is to stand by the time of what is ordered next. */
  readonly acting: Point | null;
  /** Where one of the player's who has what they came for gets away with it; nowhere while nobody has it. */
  readonly wayOut: readonly Point[];
  /** The cell the player points at, where a click would do something with it. */
  readonly pointed: PointedCell | null;
}
