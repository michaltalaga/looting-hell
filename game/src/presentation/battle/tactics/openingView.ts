import type { BoardStage } from "../boardStage";

/** From the middle of the board, where the camera starts, back to the band set down along its near edge, in metres. */
const BACK_TO_BAND = 10.5;
/** How far the camera moves in on them, in the stage's zoom steps: less on an upright screen, which shows less of the row. */
const CLOSER = 0.95;
const CLOSER_UPRIGHT = 0.5;

/** Moves the camera from the whole board to the band along its near edge, so the figures can be looked at. */
export function lookAtBand(stage: BoardStage, width: number, height: number): void {
  stage.pan(0, -BACK_TO_BAND);
  stage.zoom(width < height ? CLOSER_UPRIGHT : CLOSER);
}
