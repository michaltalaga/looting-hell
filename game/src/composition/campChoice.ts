import type { SettingStore } from "../domain/ports/settingStore";
import type { CampLooks } from "../presentation/camp/road/campLook";
import { campLooks } from "./campLooks";
import { PIXEL_SIZES, pixelStyleId } from "./pixelSizes";
import { TRIAL_FIGURES } from "./trialFigures";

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

/** What the camp is made of in the style this browser drew it in last. */
export function campLooksToOpen(settings: SettingStore): CampLooks {
  const last = settings.read(CAMP_STYLE_SETTING);
  return campLooks(PIXEL_SIZES.some((size) => pixelStyleId(size) === last) ? TRIAL_FIGURES.pixel : TRIAL_FIGURES.smooth);
}
