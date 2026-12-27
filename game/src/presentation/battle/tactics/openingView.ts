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

/** Shows a board whole, or a part of it, as large as a picture of this shape (its width over its height) holds it: how far in from its near edge to aim, and how many metres high the picture is there. `across` and `along` are its sides as the camera sees them. */
export function wholeBoard({ across, along }: { readonly across: number; readonly along: number }, aspect: number, pitch: number): { readonly nearDepth: number; readonly metresHigh: number } {
  const nearDepth = along * WHOLE_AIM;
  // The near edge is nearer the camera than the aim, so the picture spans fewer metres there: by this many.
  const lostToPerspective = 2 * Math.tan(FIELD_OF_VIEW / 2) * nearDepth * Math.cos(pitch);
  return { nearDepth, metresHigh: (Math.max(across / aspect, 2 * nearDepth * Math.sin(pitch)) + lostToPerspective) * ROOM_ROUND };
}

/** Opens a board whole, in a picture of this shape, asked for as the board opens. */
export function openingOnWhole(aspect: () => number): OpeningSight {
  return (board) => {
    const { nearDepth, metresHigh } = wholeBoard({ across: board.width, along: board.depth }, aspect(), PITCH);
    return { aim: { x: board.width / 2, z: nearDepth }, yaw: 0, pitch: PITCH, metresHigh };
  };
}
