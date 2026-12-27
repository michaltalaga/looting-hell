import { ChoiceOption } from "../application/options/choiceOption";
import type { LookChoice } from "../application/options/gameLook";
import type { PlayerOptions } from "../application/options/playerOptions";
import { SoundOptions } from "../application/sound/soundOptions";
import type { SettingStore } from "../domain/ports/settingStore";
import { PACES } from "../rules/battle/tactics/paces";
import { GAME_LOOKS } from "./gameLooks";

const LOOK_SETTING = "look";
const PACE_SETTING = "battle-pace";

/** A page's options: made once on each, and given to all it shows them in and all that goes by them. `?look=` in the page's address asks for a look, whatever was chosen last. */
export function composeOptions(settings: SettingStore, search = ""): PlayerOptions {
  return {
    look: new ChoiceOption<LookChoice>(settings, LOOK_SETTING, GAME_LOOKS, new URLSearchParams(search).get("look")),
    pace: new ChoiceOption(settings, PACE_SETTING, PACES),
    sound: new SoundOptions(settings),
  };
}
