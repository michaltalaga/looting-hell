import type { RandomSource } from "../../ports/randomSource";
import type { Board } from "../board";
import type { Find } from "../plunder";
import type { Point } from "../point";
import type { GridSpace } from "./gridSpace";
import type { Watch } from "./openingPlan";

/** What there is on a board as things are laid out on it: where somebody comes in, who keeps watch, the cells to be left alone, such as their posts, and those where something lies already. */
export interface PlunderGround {
  readonly board: Board;
  readonly space: GridSpace;
  readonly wayIn: Point;
  readonly watches: readonly Watch[];
  readonly taken: readonly Point[];
  readonly lying: readonly Point[];
}

/** What there is to be taken on a board as a battle opens, and where it lies: a provider, so that battles can differ. */
export interface PlunderPlan {
  finds(ground: PlunderGround, random: RandomSource): readonly Find[];
}
