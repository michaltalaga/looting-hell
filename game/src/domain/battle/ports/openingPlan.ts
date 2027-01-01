import type { RandomSource } from "../../ports/randomSource";
import type { Board } from "../board";
import type { Point } from "../point";
import type { PrizeKind, PrizePlace } from "../prize";
import type { GridSpace } from "./gridSpace";

/** Where one of those who keep watch stands, and which way they look. */
export interface Post {
  readonly at: Point;
  readonly facing: Point;
  /** The kind of fighter it is kept for, by id; whoever comes next where it doesn't say. */
  readonly keptFor?: string;
}

/** A group who keep watch together: where each stands as the battle opens, and the spots they walk round from there, the first the one they are at; that one alone: they stay there. */
export interface Watch {
  readonly posts: readonly Post[];
  readonly round: readonly Point[];
  /** Whether they keep what there is there, and don't leave it to see what they hear; not unless it says so. */
  readonly stays?: boolean;
}

/** The ground a prize is to lie on: a board that others come into on these cells, and those who keep watch there. */
export interface PrizeGround {
  readonly board: Board;
  readonly space: GridSpace;
  readonly entrance: readonly Point[];
  readonly watches: readonly Watch[];
}

/** Where everybody stands as a battle opens: a provider, so that battles can differ. */
export interface OpeningPlan {
  /** The open cells the side that breaks in comes in on, for this many fighters. */
  entrance(board: Board, space: GridSpace, fighters: number): readonly Point[];
  /** Where this many fighters keep watch, in groups, on a board that others come into on these cells. */
  watches(board: Board, space: GridSpace, entrance: readonly Point[], guards: number, random: RandomSource): readonly Watch[];
  /** The cells that things are carried out over by those who came in on these. */
  wayOut(board: Board, space: GridSpace, entrance: readonly Point[]): readonly Point[];
  /** Where what the others have come for lies, by those who watch over it; null where there is no place for it. */
  prize(prize: Pick<PrizeKind, "restsOn">, ground: PrizeGround, random: RandomSource): PrizePlace | null;
}
