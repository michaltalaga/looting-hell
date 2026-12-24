import type { SettingStore } from "../domain/ports/settingStore";

/** What every setting this browser keeps for the game starts with. */
export const SETTINGS_PREFIX = "looting-hell.";
/** The setting that keeps which view of the camp was looked at last. */
export const CAMP_SCENE_SETTING = "camp-scene";
/** The camp itself, drawn in 3D: the view a new player sees first. */
export const CAMP_IN_3D = "camp";

/** The view the camp opens on: the one `?camp=` in the address asks for, or the one looked at last. */
export function campSceneToOpen(search: string, settings: SettingStore): string {
  return new URLSearchParams(search).get("camp") ?? settings.read(CAMP_SCENE_SETTING) ?? CAMP_IN_3D;
}
