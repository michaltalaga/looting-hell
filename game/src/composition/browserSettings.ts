import type { SettingStore } from "../domain/ports/settingStore";
import { KeyValueSettingStore } from "../infrastructure/storage/keyValueSettingStore";

/** What the name of every setting of the game starts with. */
const PREFIX = "looting-hell.";

/** The game's settings, kept in this browser, the same on every page. */
export const browserSettings = (window: Pick<Window, "localStorage">): SettingStore => new KeyValueSettingStore(window.localStorage, PREFIX);
