import { PaceOption } from "../application/options/paceOption";
import type { PlayerOptions } from "../application/options/playerOptions";
import { SoundOptions } from "../application/sound/soundOptions";
import type { SettingStore } from "../domain/ports/settingStore";
import { PACES } from "../rules/battle/tactics/paces";

/** A page's options: made once on each, and given to all it shows them in and all that goes by them. */
export function composeOptions(settings: SettingStore): PlayerOptions {
  return { pace: new PaceOption(settings, PACES), sound: new SoundOptions(settings) };
}
