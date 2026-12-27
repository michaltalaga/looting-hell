import type { SettingStore } from "../domain/ports/settingStore";
import { KeyValueSettingStore } from "../infrastructure/storage/keyValueSettingStore";

/** What the name of every setting of the game starts with. */
const PREFIX = "looting-hell.";

/** The game's settings, kept in this browser, the same on every page. */
export const browserSettings = (window: Pick<Window, "localStorage">): SettingStore => new KeyValueSettingStore(window.localStorage, PREFIX);

/** What one tab knows for as long as it is open, also when its page is loaded anew. */
export const tabSettings = (window: Pick<Window, "sessionStorage">): SettingStore => new KeyValueSettingStore(window.sessionStorage, PREFIX);
