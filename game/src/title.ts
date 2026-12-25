import RELEASE from "virtual:game-release";
import { composeOptions } from "./composition/composeOptions";
import { composeSound } from "./composition/composeSound";
import { composeTitle, TITLE_STYLES } from "./composition/composeTitle";
import { SessionAccountStatus } from "./infrastructure/account/sessionAccountStatus";
import { LocationNavigator, PAGE_ADDRESSES } from "./infrastructure/navigation/locationNavigator";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { KeyValueSettingStore } from "./infrastructure/storage/keyValueSettingStore";
import { noDragging } from "./presentation/dom/noDragging";
import { OptionsDialog } from "./presentation/options/optionsDialog";
import { DomTitleView } from "./presentation/title/domTitleView";

const SETTINGS_PREFIX = "looting-hell.";
const SEED_RANGE = 4_294_967_296;

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
noDragging(document);

const search = new URLSearchParams(window.location.search);
const seed = seedFrom(window.location.search, () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE));
const view = new DomTitleView(root, TITLE_STYLES, {
  random: new SeededRandom(seed),
  frames: { next: (callback) => window.requestAnimationFrame(callback) },
  still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
});

const settings = new KeyValueSettingStore(window.localStorage, SETTINGS_PREFIX);
const options = composeOptions(settings);
composeSound(window, options.sound);

composeTitle({
  view,
  settings,
  navigator: new LocationNavigator((url) => window.location.assign(url), PAGE_ADDRESSES),
  account: new SessionAccountStatus((address, init) => window.fetch(address, init)),
  options: new OptionsDialog(document.body, options),
  release: RELEASE,
  requestedStyle: search.get("style"),
}).start();
