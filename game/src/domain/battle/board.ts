import type { Cover, Mood, PropDefinition, Soil } from "../model/battlefield";
import type { Area, Point } from "./point";
import { contains } from "./point";

/** Turns of a quarter circle, clockwise seen from above: 0 faces +Z. Quarter turns keep footprints exact. */
export type QuarterTurns = 0 | 1 | 2 | 3;

/** A prop standing on the board. */
export interface SceneryPiece {
  readonly propId: string;
  /** The centre of its footprint. */
  readonly at: Point;
  readonly turn: QuarterTurns;
}

/** What a piece of scenery means to the rules: the ground it covers, and how it blocks. */
export interface Obstacle {
  readonly area: Area;
  readonly height: number;
  readonly cover: Cover;
  readonly blocksMovement: boolean;
}

/** A patch of ground of another kind, such as a road. The view decides how each kind looks. */
export interface Surface {
  readonly kind: string;
  readonly area: Area;
}

/**
 * A battlefield made from a terrain type: what is drawn, and its plain geometric twin that the
 * rules read (never the 3D meshes).
 */
export interface Board {
  readonly terrainId: string;
  readonly width: number;
  readonly depth: number;
  readonly soil: Soil;
  readonly ground: string;
  readonly mood: Mood;
  readonly surfaces: readonly Surface[];
  readonly pieces: readonly SceneryPiece[];
  /** What each piece means to the rules, in the same order as the pieces. */
  readonly obstacles: readonly Obstacle[];
  /** Where each side sets up, in side order. */
  readonly deployment: readonly Area[];
}

/** The ground a piece covers once turned: a quarter turn swaps its width and depth. */
export function footprintOf(at: Point, width: number, depth: number, turn: QuarterTurns): Area {
  const across = turn % 2 === 0 ? width : depth;
  const along = turn % 2 === 0 ? depth : width;
  return { x0: at.x - across / 2, z0: at.z - along / 2, x1: at.x + across / 2, z1: at.z + along / 2 };
}

/** What a prop standing here means to the rules. */
export function obstacleOf(prop: PropDefinition, at: Point, turn: QuarterTurns): Obstacle {
  return { area: footprintOf(at, prop.size.width, prop.size.depth, turn), height: prop.size.height, cover: prop.cover, blocksMovement: prop.blocksMovement };
}

/** The board with one more piece on it, wherever it is put. */
export function withPiece(board: Board, prop: PropDefinition, at: Point, turn: QuarterTurns): Board {
  return { ...board, pieces: [...board.pieces, { propId: prop.id, at, turn }], obstacles: [...board.obstacles, obstacleOf(prop, at, turn)] };
}

/** The board without the last piece placed whose footprint holds this spot; the same board when none does. */
export function withoutPieceAt(board: Board, at: Point): Board {
  const index = board.obstacles.findLastIndex((obstacle) => contains(obstacle.area, at));
  if (index < 0) return board;
  return { ...board, pieces: board.pieces.filter((_, place) => place !== index), obstacles: board.obstacles.filter((_, place) => place !== index) };
}
