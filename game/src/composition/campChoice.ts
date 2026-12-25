import type { SettingStore } from "../domain/ports/settingStore";
import type { ReadModel } from "../presentation/battle/babylon/modelLibrary";
import { CampStyles } from "../presentation/camp/campStyles";
import { campStyles } from "./campStyles";

/** What every setting this browser keeps for the game starts with. */
export const SETTINGS_PREFIX = "looting-hell.";
/** The setting that keeps which view of the camp was looked at last. */
export const CAMP_SCENE_SETTING = "camp-scene";
/** The setting that keeps how the camp was drawn last. */
export const CAMP_STYLE_SETTING = "camp-style";
/** The camp itself, drawn live: the view a new player sees first. */
export const CAMP_IN_3D = "camp";

/** The view the camp opens on: the one `?camp=` in the address asks for, or the one looked at last. */
export function campSceneToOpen(search: string, settings: SettingStore): string {
  return new URLSearchParams(search).get("camp") ?? settings.read(CAMP_SCENE_SETTING) ?? CAMP_IN_3D;
}

/** The ways the camp can be drawn, in the one `?look=` in the address asks for, as in a battle, or the one this browser drew it in last. */
export function campStylesToOpen(search: string, settings: SettingStore, read: ReadModel): CampStyles {
  return new CampStyles(campStyles(read), { asked: new URLSearchParams(search).get("look"), last: settings.read(CAMP_STYLE_SETTING), remember: (styleId) => settings.write(CAMP_STYLE_SETTING, styleId) });
}
