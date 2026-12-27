import KEPT_FILES from "virtual:kept-files";
import { browserSettings } from "./composition/browserSettings";
import { campModelsAhead } from "./composition/campModelsAhead";
import { campStyles } from "./composition/campStyles";
import { composeCursor } from "./composition/composeCursor";
import { campPictureStore } from "./composition/pictureStores";
import { composeGames } from "./composition/composeGames";
import { composeOptions } from "./composition/composeOptions";
import { composeSound } from "./composition/composeSound";
import { dressButtons } from "./composition/uiKits";
import { SessionAccountStatus } from "./infrastructure/account/sessionAccountStatus";
import { onOwnComputer } from "./infrastructure/ownComputer";
import { LocationNavigator, PAGE_ADDRESSES } from "./infrastructure/navigation/locationNavigator";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { FetchedAhead } from "./infrastructure/site/fetchedAhead";
import { keptAddresses } from "./infrastructure/site/keptAddresses";
import { CloudGameLibrary } from "./infrastructure/storage/cloudGameLibrary";
import type { ReadModel } from "./presentation/battle/babylon/modelLibrary";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";
import { CampStyles } from "./presentation/camp/campStyles";
import { markLook } from "./presentation/dom/markLook";
import { noDragging } from "./presentation/dom/noDragging";
import { DomGamesView } from "./presentation/games/domGamesView";
import { LOOTING_HELL } from "./themes/lootingHell/lootingHellTheme";

const SEED_RANGE = 4_294_967_296;

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
noDragging(document);
dressButtons(root);

const options = composeOptions(browserSettings(window), window.location.search);
markLook(document.documentElement, options.look);
composeCursor(document, options);
const servedAt = keptAddresses(KEPT_FILES);
const readModel: ReadModel = (url) => siteModelFiles((address) => window.fetch(servedAt(address))).read(url);
/** The bands here are drawn as they were in camp. */
const styles = new CampStyles(campStyles(readModel, campPictureStore(window, servedAt)), options.look);
const campFiles = (warbandTypeId: string) => campModelsAhead(LOOTING_HELL.warbandTypes, styles.chosen.looks, warbandTypeId).map(servedAt);
const fetchQuietly = (address: string) => window.fetch(address, { priority: "low" }).then((response) => response.arrayBuffer());

const fetchFromSite = (address: string, init: RequestInit) => window.fetch(address, init);

// Nothing is played here but the clicks.
composeSound(window, options.sound);

composeGames({
  view: new DomGamesView(root, styles),
  library: new CloudGameLibrary(fetchFromSite),
  navigator: new LocationNavigator((url) => window.location.assign(url), PAGE_ADDRESSES),
  account: new SessionAccountStatus(fetchFromSite),
  headStart: new FetchedAhead(campFiles, fetchQuietly),
  choosesStart: onOwnComputer(window.location),
  random: new SeededRandom(seedFrom(window.location.search, () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE))),
}).start();
