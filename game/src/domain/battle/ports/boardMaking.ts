import type { PropDefinition, TerrainType } from "../../model/battlefield";
import type { RandomSource } from "../../ports/randomSource";
import type { Board, QuarterTurns, Surface } from "../board";
import type { Area, Point } from "../point";

/** Makes a board from a terrain type. The same dice give the same board. */
export interface BoardGenerator {
  generate(terrain: TerrainType, props: readonly PropDefinition[], random: RandomSource): Board;
}

/** The overall shape a layout gives a board, before any prop is placed. */
export interface BoardPlan {
  /** Ground nothing is placed on, such as a road. */
  readonly clear: readonly Area[];
  /** Where each side sets up, in side order. Also kept clear. */
  readonly deployment: readonly Area[];
  readonly surfaces: readonly Surface[];
  /** Which way rows of props run: along the board's width, lining its south and north edges, or along its depth, lining west and east. */
  readonly rowsAlong: "width" | "depth";
}

/** A board's overall shape, such as a street down the middle. Terrain types name one. */
export interface BoardLayout {
  plan(size: { readonly width: number; readonly depth: number }): BoardPlan;
}

/** Where one prop rule's pieces may go, and how to put one down. */
export interface PlacementSite {
  readonly width: number;
  readonly depth: number;
  readonly prop: PropDefinition;
  readonly plan: BoardPlan;
  readonly random: RandomSource;
  /** The free metres every piece keeps round it: pieces set side by side must leave this between them. */
  readonly gap: number;
  /** Puts a piece here if it fits: on the board, off clear ground and this far from other pieces (`gap` unless given; pieces that join up need none). Says whether it did. */
  put(at: Point, turn: QuarterTurns, room?: number): boolean;
}

/** A way of placing pieces, such as scattered or in rows along the edges. Prop rules name one. */
export type Placement = (site: PlacementSite, count: number) => void;
