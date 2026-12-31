import type { CampListener } from "../campMoments";
import type { PicturePart } from "../view/roadCamera";

/** Told what goes on in a camp. */
export interface StageListener {
  /** Something else stands there now. */
  readonly changed: () => void;
  /** Work on a building has come to its end: people take up their places at it. */
  readonly rested: () => void;
  readonly hear: CampListener;
  /** The part of the picture that nothing is laid over now. */
  readonly clear: () => PicturePart;
  /** Whether the player would rather see nothing move that needn't. */
  readonly still: () => boolean;
}
