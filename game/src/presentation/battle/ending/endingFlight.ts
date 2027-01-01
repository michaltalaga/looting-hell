import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import { covers } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";
import type { Sight } from "../boardSight";
import { mostHigh } from "../boardSight";
import { wholeBoard } from "../tactics/openingView";
import { FALL_SECONDS } from "./endingTimeline";

const FULL_TURN = Math.PI * 2;
/** How many metres high the picture is round the last fighter to fall: about three fighters. */
export const CLOSE_HIGH = 6.5;
/** How far the camera may turn as it closes in, in radians, the best first: a little, and further only where something stands before the fallen. */
const CLOSE_TURNS = [0.22, -0.22, 0.6, -0.6, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6];
/** What of the fallen has to be seen, in metres across the picture from where they fell: they may lie any way round. */
const LYING_ACROSS = [-0.8, -0.4, 0, 0.4, 0.8];
/** How high somebody lying there reaches, in metres. */
const LYING_HIGH = 0.3;
/** How often the way from the fallen to the camera is checked for things in between, in metres over the ground. */
const LOOK_STEP = 0.1;
/** How steeply the camera looks down on the field at the end: lower than in the battle, so that the sky of hell shows behind the title. */
const PITCH = 0.55;

/** How long the camera takes for each of its two moves, in seconds. */
export const CLOSING_SECONDS = FALL_SECONDS;
export const DRAWING_BACK_SECONDS = 3.6;

/** Close on the last fighter to fall, from as near the side the player was watching as shows them best past what stands on the board. */
export function closeOn(fallen: Point, from: Sight, board: BoardPicture, metresHigh = CLOSE_HIGH): Sight {
  const sights = CLOSE_TURNS.map((turn) => ({ aim: fallen, yaw: from.yaw + turn, pitch: from.pitch, metresHigh: Math.min(from.metresHigh, metresHigh) }));
  return sights.reduce((best, sight) => (hiddenIn(sight, board) < hiddenIn(best, board) ? sight : best));
}

/** How many of the points that show who lies at the sight's aim are behind something. */
function hiddenIn({ aim, yaw, pitch }: Sight, { obstacles }: BoardPicture): number {
  const [right, ahead] = [{ x: Math.cos(yaw), z: -Math.sin(yaw) }, { x: Math.sin(yaw), z: Math.cos(yaw) }];
  const climb = Math.tan(pitch);
  const tallest = Math.max(0, ...obstacles.map(({ height }) => height));
  const isHidden = (across: number) => {
    for (let away = 0; LYING_HIGH + away * climb < tallest; away += LOOK_STEP) {
      const at = { x: aim.x + right.x * across - ahead.x * away, z: aim.z + right.z * across - ahead.z * away };
      if (obstacles.some(({ footprint, height }) => LYING_HIGH + away * climb < height && covers(footprint, at))) return true;
    }
    return false;
  };
  return LYING_ACROSS.filter(isHidden).length;
}

/** The whole field from the player's own edge, by the shorter way round. */
export function wholeField(board: BoardPicture, from: Sight, aspect: number): Sight {
  const { nearDepth, metresHigh } = wholeBoard({ across: board.width, along: board.depth }, aspect, PITCH);
  return { aim: { x: board.width / 2, z: nearDepth }, yaw: Math.round(from.yaw / FULL_TURN) * FULL_TURN, pitch: PITCH, metresHigh: Math.min(metresHigh, mostHigh(board)) };
}
