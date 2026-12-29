import { ChoiceOption } from "../application/options/choiceOption";
import { CURSOR_SIZES, USUAL_CURSOR_SIZE } from "../application/options/cursorSize";
import type { PlayerOptions } from "../application/options/playerOptions";
import { SoundOptions } from "../application/sound/soundOptions";
import type { LookChoice } from "../application/view/offeredOptions";
import type { SettingStore } from "../domain/ports/settingStore";
import { PACES } from "../rules/battle/tactics/paces";
import { GAME_LOOKS } from "./gameLooks";

const LOOK_SETTING = "look";
const PACE_SETTING = "battle-pace";
const CURSOR_SIZE_SETTING = "cursor-size";

/** A page's options: made once on each, and given to all it shows them in and all that goes by them. `?look=` in the page's address asks for a look, whatever was chosen last. */
export function composeOptions(settings: SettingStore, search = ""): PlayerOptions {
  return {
    look: new ChoiceOption<LookChoice>(settings, LOOK_SETTING, GAME_LOOKS, new URLSearchParams(search).get("look")),
    pace: new ChoiceOption(settings, PACE_SETTING, PACES),
    cursorSize: new ChoiceOption(settings, CURSOR_SIZE_SETTING, CURSOR_SIZES, null, USUAL_CURSOR_SIZE.id),
    sound: new SoundOptions(settings),
  };
}
