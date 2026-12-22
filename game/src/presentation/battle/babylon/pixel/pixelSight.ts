import type { Board } from "../../../../domain/battle/board";
import type { Point } from "../../../../domain/battle/point";

/** How a board is looked at: what the camera aims at, how it is turned and tilted, in radians, and page pixels to a metre. */
export interface Sight {
  readonly aim: Point;
  readonly yaw: number;
  readonly pitch: number;
  readonly perMetre: number;
}

/** Remembers how a board was last looked at, so another pixel size shows the same view of it. */
export class SightKeeper {
  private readonly kept = new WeakMap<Board, Sight>();

  keep(board: Board, sight: Sight): void {
    this.kept.set(board, sight);
  }

  of(board: Board): Sight | null {
    return this.kept.get(board) ?? null;
  }
}
