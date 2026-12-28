import type { Hangs } from "../../board/missionBoardView";
import parchment1 from "./parchment-1.webp";
import parchment2 from "./parchment-2.webp";
import parchment3 from "./parchment-3.webp";

/** How one sheet hangs, and what it is written on. */
export interface SheetHang extends Hangs {
  /** The picture of its parchment. */
  readonly paper: string;
}

const HANGS: readonly [SheetHang, ...SheetHang[]] = [
  { paper: parchment1, tilt: -1.6, drop: 0 },
  { paper: parchment2, tilt: 1.1, drop: 0.037 },
  { paper: parchment3, tilt: -0.7, drop: -0.015 },
  { paper: parchment1, tilt: 1.9, drop: 0.022 },
];

/** How the sheet at this place on the board hangs, wherever the board is drawn: on the page or in the camp. */
export function hangOf(index: number): SheetHang {
  return HANGS[index % HANGS.length] ?? HANGS[0];
}
