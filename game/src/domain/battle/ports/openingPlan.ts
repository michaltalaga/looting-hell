import type { RandomSource } from "../../ports/randomSource";
import type { Board } from "../board";
import type { Point } from "../point";
import type { GridSpace } from "./gridSpace";

/** Where one of those who keep watch stands, and which way they look. */
export interface Post {
  readonly at: Point;
  readonly facing: Point;
}

/** Where everybody stands as a battle opens: a provider, so that battles can differ. */
export interface OpeningPlan {
  /** The open cells the side that breaks in comes in on, for this many fighters. */
  entrance(board: Board, space: GridSpace, fighters: number): readonly Point[];
  /** Where this many fighters keep watch, in groups, on a board that others come into on these cells. */
  posts(board: Board, space: GridSpace, entrance: readonly Point[], guards: number, random: RandomSource): readonly (readonly Post[])[];
}
