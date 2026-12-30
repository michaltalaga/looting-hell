import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import type { Sight } from "../boardSight";
import { mostHigh } from "../boardSight";
import { sweep } from "../splash/sweep";
import { wholeBoard } from "../tactics/openingView";
import { FIELD_SECONDS, LANDING_SECONDS } from "./openingTimeline";

const QUARTER_TURN = Math.PI / 2;
const RADIANS = Math.PI / 180;
/** How steeply the camera looks down on the whole field: low, so that its houses and trees stand up against hell. */
const PITCH = 0.44;
/** While the field is shown, the camera turns this far round it, in radians, and comes nearer by this share. */
const DRIFT = 0.3;
const NEARING = 0.1;

/** When the camera has landed, in seconds since an opening began that shows the field for as long as usual. */
export const LANDED = FIELD_SECONDS + LANDING_SECONDS;

/** Where the camera is at each moment of a battle's opening, in seconds since it began. */
export type OpeningFlight = (seconds: number) => Sight;

/** The shape of a picture (its width over its height) that a first sight's height is meant for: a narrower one is as many metres wide. */
const FIRST_SIGHT_ASPECT = 16 / 9;

/** The field before the battle begins: as its first sight has it, or whole from its side, the player's edge on the left and the enemy's half on the right. */
function fieldSeen(board: BoardPicture, aspect: number): Sight {
  const { firstSight, width, depth } = board;
  const highest = mostHigh(board) / (1 + NEARING);
  if (firstSight) {
    const { at, turn, metresHigh } = firstSight;
    return { aim: at, yaw: turn * RADIANS, pitch: PITCH, metresHigh: Math.min(highest, metresHigh * Math.max(1, FIRST_SIGHT_ASPECT / aspect)) };
  }
  // From the side, the board's depth runs across the picture.
  const { nearDepth, metresHigh } = wholeBoard({ across: depth, along: width }, aspect, PITCH);
  return { aim: { x: width - nearDepth, z: depth / 2 }, yaw: -QUARTER_TURN, pitch: PITCH, metresHigh: Math.min(metresHigh, highest) };
}

/**
 * The camera's way over a board as the battle opens: the field before it begins, drifting slowly for `fieldSeconds`; then in one sweep round and down to `landing`, the view the battle starts with.
 */
export function flightOver(board: BoardPicture, landing: Sight, aspect: number, fieldSeconds = FIELD_SECONDS): OpeningFlight {
  const field = fieldSeen(board, aspect);
  // The drift goes on under the sweep, so the camera never stops between the two.
  const drifting = (seconds: number): Sight => {
    const left = 1 - seconds / fieldSeconds;
    return { ...field, yaw: field.yaw - DRIFT * left, metresHigh: field.metresHigh * (1 + NEARING * left) };
  };
  return (seconds) => (seconds < fieldSeconds + LANDING_SECONDS ? sweep(drifting(seconds), landing, (seconds - fieldSeconds) / LANDING_SECONDS) : landing);
}

/** The same without moving, for a player who asked for less motion: the whole field, then a cut to the landing. */
export function cutOver(board: BoardPicture, landing: Sight, aspect: number, fieldSeconds = FIELD_SECONDS): OpeningFlight {
  const whole = flightOver(board, landing, aspect, fieldSeconds)(fieldSeconds);
  return (seconds) => (seconds < fieldSeconds ? whole : landing);
}
