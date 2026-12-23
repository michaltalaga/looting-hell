import type { OpeningSight } from "../boardSight";

/** How far the band set down along the board's near edge stands from that edge, in metres. */
const BAND_FROM_EDGE = 4.5;
const PITCH = 0.77;
/** How many metres of the picture's height show them: more on an upright screen, which shows less of the row. */
const METRES_HIGH = 11.3;
const METRES_HIGH_UPRIGHT = 17.7;

/** Opens a board on the band along its near edge, near enough for the figures to be looked at, on a screen of this size. */
export function openingOnBand(width: number, height: number): OpeningSight {
  return (board) => ({ aim: { x: board.width / 2, z: BAND_FROM_EDGE }, yaw: 0, pitch: PITCH, metresHigh: width < height ? METRES_HIGH_UPRIGHT : METRES_HIGH });
}
