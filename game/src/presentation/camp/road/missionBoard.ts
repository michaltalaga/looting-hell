import { SHEET_RATIO } from "../../board/missionBoardView";
import { Matrix, spotIn } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";
import type { Standing } from "./ground";
import { besideOf, turnedBetween } from "./ground";
import type { Thing } from "./thing";
import { placeMatrix } from "./thing";

/** The part of a thing that the missions' sheets are nailed to, such as planks of an old gate, in metres as the thing was made: how wide and high it is, how high its middle, and how far before the thing's own middle. */
export interface Planks {
  readonly wide: number;
  readonly high: number;
  readonly middle: number;
  readonly out: number;
  /** The side of the thing it is on, as degrees from its front; the front itself when left out. */
  readonly turn?: number;
}

/** What the missions are nailed to, where it stands and as it leans, and how many times its made size it is drawn. */
export type StandingBoard = Standing & Pick<Thing, "scale" | "leans"> & { readonly planks: Planks };

const RADIANS = Math.PI / 180;

/** What stands on the board's planks in the scene, on ground so high: from axes at the foot of the side they are on, which looks along +Z there, with its right, as one looks at it, along -X. */
export function planksPlace(board: StandingBoard, height: number): Matrix {
  return Matrix.RotationY(-(board.planks.turn ?? 0) * RADIANS).multiply(placeMatrix({ ...board, height }));
}

/** Where a point of its planks is, so far to the right of and above their middle as one looks at them, in metres as the board was made. */
function onPlanks(board: StandingBoard, height: number, right: number, up: number): Vector3 {
  const { middle, out } = board.planks;
  return spotIn({ x: -right, y: middle + up, z: out }, planksPlace(board, height));
}

/** Where the corners of its planks are, clockwise from the top left one as one looks at them, on ground so high. */
export function planksOf(board: StandingBoard, height: number): readonly Vector3[] {
  const [side, up] = [board.planks.wide / 2, board.planks.high / 2];
  return ([[-side, up], [side, up], [side, -up], [-side, -up]] as const).map(([right, over]) => onPlanks(board, height, right, over));
}

/** A sheet is never wider than this, in metres, and hangs this share of its width from the next. */
const SHEET = { ratio: SHEET_RATIO, widest: 0.95, apart: 0.09 } as const;

/** Where a sheet is nailed: its middle, to the right of and above the middle of the planks as one looks at them, and its size, in metres. */
export interface NailedSheet {
  readonly right: number;
  readonly up: number;
  readonly wide: number;
  readonly high: number;
}

/** Finds a place on the planks for every mission's sheet, however many there are: side by side, in as many rows as leave them largest. */
export function nailSheets(count: number, { wide: across, high: down }: Pick<Planks, "wide" | "high">): readonly NailedSheet[] {
  if (count === 0) return [];
  const layouts = Array.from({ length: count }, (_, index) => {
    const rows = index + 1;
    const columns = Math.ceil(count / rows);
    const widest = across / (columns + (columns - 1) * SHEET.apart);
    const highest = down / (rows * SHEET.ratio + (rows - 1) * SHEET.apart);
    return { rows, columns, wide: Math.min(SHEET.widest, widest, highest) };
  });
  const { rows, columns, wide } = layouts.reduce((best, layout) => (layout.wide > best.wide ? layout : best));
  const high = wide * SHEET.ratio;
  const gap = wide * SHEET.apart;
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    const inRow = Math.min(columns, count - row * columns);
    return { right: ((index % columns) - (inRow - 1) / 2) * (wide + gap), up: ((rows - 1) / 2 - row) * (high + gap), wide, high };
  });
}

/** Part of the view, in pixels from its top left corner. */
export interface Room {
  readonly left: number;
  readonly top: number;
  readonly wide: number;
  readonly high: number;
}

/** Where the viewer stands and the way they look, level with the ground: how high their eyes are, in metres, and `turn` in degrees, 0 away from the camp's usual viewer. */
export interface Lookout {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
}

/** The planks fill at least this share of the view's height, and the viewer never stands further off than this, in metres of a board as large as it is made: what is about the board would be in the way. */
const CLOSE = { share: 0.85, farthest: 4.6 } as const;

/**
 * Where to stand, straight before the board, for its sheets to be seen right behind the room given, in a view this
 * large that opens this many radians from top to bottom. The planks fill the view when the room is far from their shape.
 */
export function readingSpot(board: StandingBoard, ground: number, count: number, room: Room, view: { readonly wide: number; readonly high: number }, opening: number): Lookout {
  const { scale = 1, planks } = board;
  const sheets = nailSheets(count, planks);
  const extent = (from: "right" | "up", size: "wide" | "high") => Math.max(0, ...sheets.map((sheet) => 2 * Math.abs(sheet[from]) + sheet[size]));
  const spread = 2 * Math.tan(opening / 2);
  const behindRoom = Math.min(extent("right", "wide") / Math.max(1, room.wide), extent("up", "high") / Math.max(1, room.high));
  const perPixel = Math.min(Math.max(behindRoom, planks.high / (CLOSE.share * view.high)), (CLOSE.farthest * spread) / view.high);
  const aside = (view.wide / 2 - (room.left + room.wide / 2)) * perPixel;
  const middle = onPlanks(board, ground, 0, 0);
  const turn = turnedBetween(0, board.turn + (planks.turn ?? 0));
  const { x, z } = besideOf({ x: middle.x, z: middle.z, turn }, { x: aside, out: (perPixel * view.high) / spread, turn: 0 }, scale);
  return { x, z, y: middle.y + (room.top + room.high / 2 - view.high / 2) * perPixel * scale, turn: -turn };
}
