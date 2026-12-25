import type { Board } from "../../../domain/battle/board";
import type { Point } from "../../../domain/battle/point";
import type { Sight } from "../boardSight";
import { mostHigh } from "../boardSight";
import { wholeBoard } from "../tactics/openingView";
import { FALL_SECONDS } from "./endingTimeline";

const FULL_TURN = Math.PI * 2;
/** How many metres high the picture is round the last fighter to fall: about three fighters. */
const CLOSE_HIGH = 6.5;
/** How far the camera turns as it closes in, in radians: a little, so that nothing comes between it and the fallen that wasn't there before. */
const CLOSE_TURN = 0.22;
/** How steeply the camera looks down on the field at the end: lower than in the battle, so that the sky of hell shows behind the title. */
const PITCH = 0.55;

/** How long the camera takes for each of its two moves, in seconds. */
export const CLOSING_SECONDS = FALL_SECONDS;
export const DRAWING_BACK_SECONDS = 3.6;

/** Close on the last fighter to fall, from about the side the player was watching. */
export function closeOn(fallen: Point, from: Sight): Sight {
  return { aim: fallen, yaw: from.yaw + CLOSE_TURN, pitch: from.pitch, metresHigh: Math.min(from.metresHigh, CLOSE_HIGH) };
}

/** The whole field from the player's own edge, by the shorter way round. */
export function wholeField(board: Board, from: Sight, aspect: number): Sight {
  const { nearDepth, metresHigh } = wholeBoard({ across: board.width, along: board.depth }, aspect, PITCH);
  return { aim: { x: board.width / 2, z: nearDepth }, yaw: Math.round(from.yaw / FULL_TURN) * FULL_TURN, pitch: PITCH, metresHigh: Math.min(metresHigh, mostHigh(board)) };
}
