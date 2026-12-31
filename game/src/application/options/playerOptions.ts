import type { Pace } from "../../domain/battle/pace";
import type { SoundOptions } from "../sound/soundOptions";
import type { LookChoice, NamedChoice, OfferedOptions } from "../view/offeredOptions";
import type { ChoiceOption } from "./choiceOption";
import type { CursorSize } from "./cursorSize";
import type { MovementChoice } from "./movementChoice";

/** All that the player sets to their liking, the same wherever the options are opened. */
export interface PlayerOptions extends OfferedOptions {
  readonly look: ChoiceOption<LookChoice>;
  readonly pace: ChoiceOption<Pace>;
  readonly movement: ChoiceOption<MovementChoice>;
  readonly cursorSize: ChoiceOption<CursorSize>;
  readonly recording?: ChoiceOption<NamedChoice>;
  readonly sound: SoundOptions;
}
