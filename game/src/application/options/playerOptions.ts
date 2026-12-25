import type { SoundOptions } from "../sound/soundOptions";
import type { PaceOption } from "./paceOption";

/** All that the player sets to their liking, the same wherever the options are opened. */
export interface PlayerOptions {
  readonly pace: PaceOption;
  readonly sound: SoundOptions;
}
