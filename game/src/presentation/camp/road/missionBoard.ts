import { SHEET_RATIO } from "../../board/missionBoardView";
import type { Standing } from "./ground";
import { besideOf } from "./ground";

/** A board where it stands, and how many times its made size it is drawn. */
export type StandingBoard = Standing & { readonly scale?: number };

/** The part of the mission board's planks the sheets are nailed to, in metres: how wide and high, how high its middle is, and how far before the board's own middle. `mission_board` in `pipeline/camp/gathering.py` is sculpted to it. */
export const PLANKS = { wide: 4, high: 1.38, middle: 1.68, out: 0.075 } as const;
/** How wide the whole board is and how high its planks reach, in metres. */
export const BOARD = { wide: 4.9, high: 2.55 } as const;

/** Where the corners of its planks are, clockwise from the top left one as one looks at them: `y` is how high over the ground it stands on. */
export function plankCorners(board: StandingBoard): readonly { readonly x: number; readonly y: number; readonly z: number }[] {
  const { scale = 1 } = board;
  const [low, high, side] = [PLANKS.middle - PLANKS.high / 2, BOARD.high, BOARD.wide / 2];
  return [[-side, high], [side, high], [side, low], [-side, low]].map(([right = 0, y = 0]) => {
    const { x, z } = besideOf(board, { x: right, out: PLANKS.out, turn: 0 }, scale);
    return { x, y: y * scale, z };
  });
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
export function nailSheets(count: number): readonly NailedSheet[] {
  if (count === 0) return [];
  const layouts = Array.from({ length: count }, (_, index) => {
    const rows = index + 1;
    const columns = Math.ceil(count / rows);
    const across = PLANKS.wide / (columns + (columns - 1) * SHEET.apart);
    const down = PLANKS.high / (rows * SHEET.ratio + (rows - 1) * SHEET.apart);
    return { rows, columns, wide: Math.min(SHEET.widest, across, down) };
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
  const { scale = 1 } = board;
  const sheets = nailSheets(count);
  const extent = (from: "right" | "up", size: "wide" | "high") => Math.max(0, ...sheets.map((sheet) => 2 * Math.abs(sheet[from]) + sheet[size]));
  const spread = 2 * Math.tan(opening / 2);
  const behindRoom = Math.min(extent("right", "wide") / Math.max(1, room.wide), extent("up", "high") / Math.max(1, room.high));
  const perPixel = Math.min(Math.max(behindRoom, PLANKS.high / (CLOSE.share * view.high)), (CLOSE.farthest * spread) / view.high);
  const aside = (view.wide / 2 - (room.left + room.wide / 2)) * perPixel;
  const { x, z } = besideOf(board, { x: aside, out: PLANKS.out + (perPixel * view.high) / spread, turn: 0 }, scale);
  return { x, z, y: ground + (PLANKS.middle + (room.top + room.high / 2 - view.high / 2) * perPixel) * scale, turn: -board.turn };
}
