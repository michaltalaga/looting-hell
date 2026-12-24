import { FIELD_OF_VIEW } from "../boardSight";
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

/** Room left round a board shown whole, as a share of its size. */
const ROOM_ROUND = 1.06;
/** How far up a board shown whole the camera aims, as a share of its depth: short of the middle, as its near half looks larger, so that both its edges stand as far from the picture's. */
const WHOLE_AIM = 0.35;

/** Opens a board whole, as large as a picture of this shape (its width over its height, asked for as the board opens) holds it. */
export function openingOnWhole(aspect: () => number): OpeningSight {
  return (board) => {
    const nearDepth = board.depth * WHOLE_AIM;
    // The near edge is nearer the camera than the aim, so the picture spans fewer metres there: by this many.
    const lostToPerspective = 2 * Math.tan(FIELD_OF_VIEW / 2) * nearDepth * Math.cos(PITCH);
    const metresHigh = (Math.max(board.width / aspect(), 2 * nearDepth * Math.sin(PITCH)) + lostToPerspective) * ROOM_ROUND;
    return { aim: { x: board.width / 2, z: nearDepth }, yaw: 0, pitch: PITCH, metresHigh };
  };
}
