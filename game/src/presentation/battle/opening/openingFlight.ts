import type { Board } from "../../../domain/battle/board";
import type { Sight } from "../boardSight";
import { mostHigh } from "../boardSight";
import { wholeBoard } from "../tactics/openingView";
import { BATTLE_SECONDS, DEPLOYMENT_SECONDS } from "./openingTimeline";

const QUARTER_TURN = Math.PI / 2;
/** How steeply the camera looks down on the whole field: low, so that its houses and trees stand up against hell. */
const PITCH = 0.44;
/** While the field is shown whole, the camera turns this far round it, in radians, ending square to its side, and comes nearer by this share. */
const DRIFT = 0.3;
const NEARING = 0.1;

/** When the camera has landed, in seconds since the opening began. */
export const LANDED = BATTLE_SECONDS + DEPLOYMENT_SECONDS;

/** Where the camera is at each moment of a battle's opening, in seconds since it began. */
export type OpeningFlight = (seconds: number) => Sight;

/**
 * The camera's way over a board as the battle opens: the whole field from its side, the player's edge on the left and the
 * enemy's half on the right, drifting slowly; then in one sweep round and down to `landing`, the view the battle starts with.
 */
export function flightOver(board: Board, landing: Sight, aspect: number): OpeningFlight {
  // From the side, the board's depth runs across the picture.
  const { nearDepth, metresHigh } = wholeBoard({ across: board.depth, along: board.width }, aspect, PITCH);
  const side: Sight = { aim: { x: board.width - nearDepth, z: board.depth / 2 }, yaw: -QUARTER_TURN, pitch: PITCH, metresHigh: Math.min(metresHigh, mostHigh(board) / (1 + NEARING)) };
  // The drift goes on under the sweep, so the camera never stops between the two.
  const drifting = (seconds: number): Sight => {
    const left = 1 - seconds / BATTLE_SECONDS;
    return { ...side, yaw: side.yaw - DRIFT * left, metresHigh: side.metresHigh * (1 + NEARING * left) };
  };
  return (seconds) => (seconds < LANDED ? between(drifting(seconds), landing, eased((seconds - BATTLE_SECONDS) / DEPLOYMENT_SECONDS)) : landing);
}

/** The same without moving, for a player who asked for less motion: the whole field, then a cut to the landing. */
export function cutOver(board: Board, landing: Sight, aspect: number): OpeningFlight {
  const whole = flightOver(board, landing, aspect)(BATTLE_SECONDS);
  return (seconds) => (seconds < BATTLE_SECONDS ? whole : landing);
}

/** A share of the way from one sight to another; the nearness goes by equal factors, so the zoom looks even. */
function between(one: Sight, other: Sight, share: number): Sight {
  const mixed = (from: number, to: number) => from + (to - from) * share;
  return {
    aim: { x: mixed(one.aim.x, other.aim.x), z: mixed(one.aim.z, other.aim.z) },
    yaw: mixed(one.yaw, other.yaw),
    pitch: mixed(one.pitch, other.pitch),
    metresHigh: one.metresHigh * (other.metresHigh / one.metresHigh) ** share,
  };
}

/** Slow at both ends and quick between them, its speed changing smoothly; still before 0 and after 1. */
function eased(share: number): number {
  const t = Math.min(1, Math.max(0, share));
  return t * t * t * (t * (t * 6 - 15) + 10);
}
