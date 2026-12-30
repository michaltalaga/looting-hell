import type { PropDefinition, TerrainType } from "../../model/battlefield";
import type { RandomSource } from "../../ports/randomSource";
import type { Board, Obstacle, Surface } from "../board";
import type { Area, Point } from "../point";
import type { Seating } from "./seating";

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
export type BoardRequirement = (draft: BoardDraft, added: readonly Obstacle[]) => boolean;

/** How a piece is put down, where not as pieces usually are. */
export interface PutWays {
  /** How many metres stay free between it and other pieces; `gap` unless given, and pieces that join up need none. */
  readonly room?: number;
  /** Another prop in place of the rule's own. */
  readonly prop?: PropDefinition;
  /** Right where it is asked for, not moved to fit the cells: for pieces that already stand as they fit together. */
  readonly exactly?: boolean;
}

/** Where one prop rule's pieces may go, and how to put one down. */
export interface PlacementSite {
  readonly width: number;
  readonly depth: number;
  /** The ground that spots are thrown for on: all of the board, or the patch of it that the rule is for. */
  readonly ground: Area;
  readonly prop: PropDefinition;
  /** What a line of the rule's pieces begins with, or null when it begins as it goes on. */
  readonly lineStart: PropDefinition | null;
  readonly plan: BoardPlan;
  readonly random: RandomSource;
  /** The free metres every piece keeps round it: pieces set side by side must leave this between them. */
  readonly gap: number;
  /** How the board's cells take what stands on them. */
  readonly seating: Seating;
  /**
   * Puts a piece here if it fits: on the board, off clear ground, away from other pieces, and the board keeps what
   * every board must. One that fighters can't walk through is moved a little, to where it fits the cells best. Says whether it is put down.
   */
  put(at: Point, turn: number, ways?: PutWays): boolean;
}

/** A way of placing pieces, such as scattered or in rows along the edges. Prop rules name one. */
export type Placement = (site: PlacementSite, count: number) => void;
