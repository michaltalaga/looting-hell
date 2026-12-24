import type { Board } from "../../domain/battle/board";
import type { Point } from "../../domain/battle/point";

/** How a board is looked at, whatever draws it: another look given the same sight shows the same spot, as large and from the same side. */
export interface Sight {
  /** The spot of the ground in the middle of the picture. */
  readonly aim: Point;
  /** The turn about the upright, in radians: 0 looks along +z, more than 0 toward +x. */
  readonly yaw: number;
  /** How steeply it looks down, in radians: 0 is level. */
  readonly pitch: number;
  /** How many metres the picture's height spans at its aim. */
  readonly metresHigh: number;
}

/** How low and high the pitch may go, and how few metres high the picture may be: the same in every look, so none has to move what another showed. */
export const LOWEST_PITCH = 0.22;
export const HIGHEST_PITCH = 1.32;
export const LEAST_HIGH = 4.25;
/** How many metres high the picture may be, in lengths of the board's longer side. */
const MOST_HIGH_SHARE = 1.35;

export function mostHigh(board: Board): number {
  return Math.max(board.width, board.depth) * MOST_HIGH_SHARE;
}

/** How wide a look with perspective sees, top to bottom, in radians: alike in every such look, so near things are as much larger in each. */
export const FIELD_OF_VIEW = 0.8;

/** How far from its aim a camera that sees this wide stands for its picture to span this many metres there, top to bottom. */
export function distanceFor(metresHigh: number, fieldOfView = FIELD_OF_VIEW): number {
  return metresHigh / (2 * Math.tan(fieldOfView / 2));
}

/** Whether one board stands where the other did: another roll of the same terrain, or the same board with a prop set down or taken away. A look showing it goes on from where its camera is. */
export function isSamePlace(before: Board | null, after: Board): boolean {
  return before?.terrainId === after.terrainId && before.width === after.width && before.depth === after.depth;
}

/** How a board not yet looked at is first shown. */
export type OpeningSight = (board: Board) => Sight;

/** Remembers how a board was last looked at, so that another look shows the same view of it. A board shown on other ground or in another light is the same one while it holds the same pieces. */
export class SightKeeper {
  private readonly kept = new WeakMap<Board["pieces"], Sight>();
  private readonly opening: OpeningSight | null;

  /** Without an opening, each look shows a new board in its own way. */
  constructor(opening: OpeningSight | null = null) {
    this.opening = opening;
  }

  keep(board: Board, sight: Sight): void {
    this.kept.set(board.pieces, sight);
  }

  of(board: Board): Sight | null {
    return this.kept.get(board.pieces) ?? this.opening?.(board) ?? null;
  }
}
