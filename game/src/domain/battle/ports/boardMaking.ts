import type { PropDefinition, TerrainType } from "../../model/battlefield";
import type { RandomSource } from "../../ports/randomSource";
import type { Board, Obstacle, QuarterTurns, Surface } from "../board";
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

/** A board while it is being made: its size and shape, and what stands on it so far. */
export interface BoardDraft {
  readonly width: number;
  readonly depth: number;
  readonly plan: BoardPlan;
  readonly obstacles: readonly Obstacle[];
}

/**
 * Something every board must keep whatever is put on it, such as ways across. Asked before each piece
 * goes down, whether the board would still keep it with that piece; one that would break it isn't put there.
 */
export type BoardRequirement = (draft: BoardDraft, added: Obstacle) => boolean;

/** Where one prop rule's pieces may go, and how to put one down. */
export interface PlacementSite {
  readonly width: number;
  readonly depth: number;
  readonly prop: PropDefinition;
  /** What a line of the rule's pieces begins with, or null when it begins as it goes on. */
  readonly lineStart: PropDefinition | null;
  readonly plan: BoardPlan;
  readonly random: RandomSource;
  /** The free metres every piece keeps round it: pieces set side by side must leave this between them. */
  readonly gap: number;
  /** Puts a piece here if it fits: on the board, off clear ground, this far from other pieces (`gap` unless given; pieces that join up need none), and the board keeps what every board must. Says whether it did. The piece is the rule's own prop unless another is given. */
  put(at: Point, turn: QuarterTurns, room?: number, prop?: PropDefinition): boolean;
}

/** A way of placing pieces, such as scattered or in rows along the edges. Prop rules name one. */
export type Placement = (site: PlacementSite, count: number) => void;
