import type { Board } from "../board";
import type { Point } from "../point";
import type { GridSpace } from "./gridSpace";

/** Where each side of a turn-based battle may set its fighters down: a provider, so scenarios can differ. */
export interface DeploymentPlan {
  /** The open cells a side may set this many fighters down in, by its place in the order of sides. */
  zone(board: Board, space: GridSpace, sideIndex: number, fighters: number): readonly Point[];
}
