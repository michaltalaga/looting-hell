import KEPT_FILES from "virtual:kept-files";
import { CAMP_IN_3D, campSceneToOpen, campStylesToOpen, SETTINGS_PREFIX } from "./composition/campChoice";
import { campModelsAhead } from "./composition/campModelsAhead";
import { composeGames } from "./composition/composeGames";
import { composeSound } from "./composition/composeSound";
import { SessionAccountStatus } from "./infrastructure/account/sessionAccountStatus";
import { onOwnComputer } from "./infrastructure/ownComputer";
import { LocationNavigator, PAGE_ADDRESSES } from "./infrastructure/navigation/locationNavigator";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { FetchedAhead } from "./infrastructure/site/fetchedAhead";
import { keptAddresses } from "./infrastructure/site/keptAddresses";
import { CloudGameLibrary } from "./infrastructure/storage/cloudGameLibrary";
import { KeyValueSettingStore } from "./infrastructure/storage/keyValueSettingStore";
import type { ReadModel } from "./presentation/battle/babylon/modelLibrary";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";
import { DomGamesView } from "./presentation/games/domGamesView";
import { LOOTING_HELL } from "./themes/lootingHell/lootingHellTheme";

const SEED_RANGE = 4_294_967_296;

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

const settings = new KeyValueSettingStore(window.localStorage, SETTINGS_PREFIX);
const servedAt = keptAddresses(KEPT_FILES);
const readModel: ReadModel = (url) => siteModelFiles((address) => window.fetch(servedAt(address))).read(url);
/** The bands here are drawn as they were in camp. */
const styles = campStylesToOpen(window.location.search, settings, readModel);
/** What the camp itself is made of: nothing for a player who left it on another view, which needs none of it. */
const campFiles = (warbandTypeId: string) => (campSceneToOpen("", settings) === CAMP_IN_3D ? campModelsAhead(LOOTING_HELL.warbandTypes, styles.chosen.looks, warbandTypeId).map(servedAt) : []);
const fetchQuietly = (address: string) => window.fetch(address, { priority: "low" }).then((response) => response.arrayBuffer());

const fetchFromSite = (address: string, init: RequestInit) => window.fetch(address, init);

// Nothing is played here but the clicks.
composeSound(window, settings);

composeGames({
  view: new DomGamesView(root, styles),
  library: new CloudGameLibrary(fetchFromSite),
  navigator: new LocationNavigator((url) => window.location.assign(url), PAGE_ADDRESSES),
  account: new SessionAccountStatus(fetchFromSite),
  headStart: new FetchedAhead(campFiles, fetchQuietly),
  choosesStart: onOwnComputer(window.location),
  random: new SeededRandom(seedFrom(window.location.search, () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE))),
}).start();
