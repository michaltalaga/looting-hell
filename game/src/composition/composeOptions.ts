import { ChoiceOption } from "../application/options/choiceOption";
import { CURSOR_SIZES, USUAL_CURSOR_SIZE } from "../application/options/cursorSize";
import type { MovementChoice } from "../application/options/movementChoice";
import type { PlayerOptions } from "../application/options/playerOptions";
import { RECORDING_CHOICES } from "../application/view/recordingChoice";
import { SoundOptions } from "../application/sound/soundOptions";
import type { LookChoice } from "../application/view/offeredOptions";
import type { SettingStore } from "../domain/ports/settingStore";
import { PACES } from "../rules/battle/tactics/paces";
import { GAME_LOOKS } from "./gameLooks";
import { MOVEMENT_CHOICE, MOVEMENTS } from "./movements";

const LOOK_SETTING = "look";
const PACE_SETTING = "battle-pace";
const MOVEMENT_SETTING = "battle-movement";
const CURSOR_SIZE_SETTING = "cursor-size";
/** Not kept at all until the player has said whether they may be recorded. */
export const RECORDING_SETTING = "recording";

/** A page's options: made once on each, and given to all it shows them in and all that goes by them. `?look=` in the page's address asks for a look, and `?move=` for a way to get about in battles, whatever was chosen last. `canBeRecorded`: whether the page has what records how the player plays. */
export function composeOptions(settings: SettingStore, search = "", canBeRecorded = false): PlayerOptions {
  const asked = new URLSearchParams(search);
  return {
    look: new ChoiceOption<LookChoice>(settings, LOOK_SETTING, GAME_LOOKS, asked.get("look")),
    pace: new ChoiceOption(settings, PACE_SETTING, PACES),
    movement: new ChoiceOption<MovementChoice>(settings, MOVEMENT_SETTING, MOVEMENTS, asked.get(MOVEMENT_CHOICE)),
    cursorSize: new ChoiceOption(settings, CURSOR_SIZE_SETTING, CURSOR_SIZES, null, USUAL_CURSOR_SIZE.id),
    ...(canBeRecorded ? { recording: new ChoiceOption(settings, RECORDING_SETTING, RECORDING_CHOICES) } : {}),
    sound: new SoundOptions(settings),
  };
}
