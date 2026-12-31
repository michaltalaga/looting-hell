import type { BoardPicture } from "../../application/view/battle/boardPicture";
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

export function mostHigh(board: BoardPicture): number {
  return Math.max(board.width, board.depth) * MOST_HIGH_SHARE;
}

/** How wide a look with perspective sees, top to bottom, in radians: alike in every such look, so near things are as much larger in each. */
export const FIELD_OF_VIEW = 0.8;

/** How far from its aim a camera that sees this wide stands for its picture to span this many metres there, top to bottom. */
export function distanceFor(metresHigh: number, fieldOfView = FIELD_OF_VIEW): number {
  return metresHigh / (2 * Math.tan(fieldOfView / 2));
}

/** The same spot looked at from further to the side, more than 0 to see what is on the right, and from higher, in radians, as far as any look goes. */
export function turnedBy(sight: Sight, turn: number, tilt: number): Sight {
  return { ...sight, yaw: sight.yaw + turn, pitch: Math.min(HIGHEST_PITCH, Math.max(LOWEST_PITCH, sight.pitch + tilt)) };
}

/** The ground in a picture goes along with the pointer, but where it lies far off, as if it went no faster than this many times as fast as what is in the middle. */
const FASTEST_ALONG = 4;

/** A picture so many pixels high in which the pointer went so many of them to the right and down, and the ground it was over and came over, where there was any. */
export interface PointerWay {
  readonly right: number;
  readonly down: number;
  readonly height: number;
  readonly from: Point | null;
  readonly to: Point | null;
}

/** The view after the pointer took the ground along with it. */
export function draggedBy(sight: Sight, { right, down, height, from, to }: PointerWay): Sight {
  const perPixel = sight.metresHigh / Math.max(height, 1);
  const [aside, on] = [-right * perPixel, (down * perPixel) / Math.sin(sight.pitch)];
  const [sin, cos] = [Math.sin(sight.yaw), Math.cos(sight.yaw)];
  const inMiddle = { x: cos * aside + sin * on, z: cos * on - sin * aside };
  const furthest = FASTEST_ALONG * Math.hypot(inMiddle.x, inMiddle.z);
  const way = from && to ? { x: from.x - to.x, z: from.z - to.z } : { x: inMiddle.x * FASTEST_ALONG, z: inMiddle.z * FASTEST_ALONG };
  const share = Math.min(1, furthest / Math.max(Math.hypot(way.x, way.z), Number.EPSILON));
  return { ...sight, aim: { x: sight.aim.x + way.x * share, z: sight.aim.z + way.z * share } };
}

/** The view that has become `now` as it came nearer than it was or further off, moved so that this spot of the ground is still where it was in the picture. */
export function holding(spot: Point, before: Sight, now: Sight): Sight {
  const share = now.metresHigh / before.metresHigh;
  return { ...now, aim: { x: spot.x + (before.aim.x - spot.x) * share, z: spot.z + (before.aim.z - spot.z) * share } };
}

/** Whether one board stands where the other did: another roll of the same terrain, or the same board with a prop set down or taken away. A look showing it goes on from where its camera is. */
export function isSamePlace(before: BoardPicture | null, after: BoardPicture): boolean {
  return before?.terrainId === after.terrainId && before.width === after.width && before.depth === after.depth;
}

/** How a board not yet looked at is first shown. */
export type OpeningSight = (board: BoardPicture) => Sight;

/** Remembers how a board was last looked at, so that another look shows the same view of it. A board shown on other ground or in another light is the same one while it holds the same pieces. */
export class SightKeeper {
  private readonly kept = new WeakMap<BoardPicture["pieces"], Sight>();
  private readonly opening: OpeningSight | null;

  /** Without an opening, each look shows a new board in its own way. */
  constructor(opening: OpeningSight | null = null) {
    this.opening = opening;
  }

  keep(board: BoardPicture, sight: Sight): void {
    this.kept.set(board.pieces, sight);
  }

  of(board: BoardPicture): Sight | null {
    return this.kept.get(board.pieces) ?? this.opening?.(board) ?? null;
  }
}

/** Whether the board is looked at in the very same way. */
export function isSameSight(one: Sight, other: Sight): boolean {
  return one.aim.x === other.aim.x && one.aim.z === other.aim.z && one.yaw === other.yaw && one.pitch === other.pitch && one.metresHigh === other.metresHigh;
}
