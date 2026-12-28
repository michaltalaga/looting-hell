import { adminAccess } from "./composition/adminAccess";
import { browserSettings } from "./composition/browserSettings";
import { campModelsAhead } from "./composition/campModelsAhead";
import { campStyles } from "./composition/campStyles";
import { composeCursor } from "./composition/composeCursor";
import { campPictureStore } from "./composition/pictureStores";
import { composeGames } from "./composition/composeGames";
import { composeOptions } from "./composition/composeOptions";
import { composeSound } from "./composition/composeSound";
import { playersGames } from "./composition/playersGames";
import { dressButtons } from "./composition/uiKits";
import { SessionAccountStatus } from "./infrastructure/account/sessionAccountStatus";
import { FetchedAhead } from "./infrastructure/site/fetchedAhead";
import { fetchFromSite, openPage, pageNavigator, pageRandom } from "./page";
import { CampStyles } from "./presentation/camp/campStyles";
import { markLook } from "./presentation/dom/markLook";
import { DomGamesView } from "./presentation/games/domGamesView";
import { servedAt, siteFiles } from "./siteFiles";
import { LOOTING_HELL } from "./themes/lootingHell/lootingHellTheme";

const root = openPage();
dressButtons(root);

const options = composeOptions(browserSettings(window), window.location.search);
markLook(document.documentElement, options.look);
composeCursor(document, options);
/** The bands here are drawn as they were in camp. */
const styles = new CampStyles(campStyles((url) => siteFiles.read(url), campPictureStore(window, servedAt)), options.look);
const campFiles = (warbandTypeId: string) => campModelsAhead(LOOTING_HELL.warbandTypes, styles.chosen.looks, warbandTypeId).map(servedAt);
const fetchQuietly = (address: string) => window.fetch(address, { priority: "low" }).then((response) => response.arrayBuffer());

// Nothing is played here but the clicks.
composeSound(window, options.sound);

composeGames({
  view: new DomGamesView(root, styles),
  library: playersGames(fetchFromSite, window),
  navigator: pageNavigator(),
  account: new SessionAccountStatus(fetchFromSite),
  admin: adminAccess(window.location, fetchFromSite),
  headStart: new FetchedAhead(campFiles, fetchQuietly),
  random: pageRandom(),
}).start();
