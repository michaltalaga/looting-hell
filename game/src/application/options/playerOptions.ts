import type { Pace } from "../../domain/battle/pace";
import type { SoundOptions } from "../sound/soundOptions";
import type { ChoiceOption } from "./choiceOption";
import type { CursorSize } from "./cursorSize";
import type { LookChoice } from "./gameLook";

/** All that the player sets to their liking, the same wherever the options are opened. */
export interface PlayerOptions {
  /** How the whole game is drawn: one choice for every screen. */
  readonly look: ChoiceOption<LookChoice>;
  /** How fast fighters move in battle. */
  readonly pace: ChoiceOption<Pace>;
  /** How large the mouse's cursor is. */
  readonly cursorSize: ChoiceOption<CursorSize>;
  readonly sound: SoundOptions;
}

/** What a page lets the player set: all of it, but for the game's look on one that has looks of its own, as the trial battle does. */
export type OfferedOptions = Omit<PlayerOptions, "look"> & Partial<Pick<PlayerOptions, "look">>;
