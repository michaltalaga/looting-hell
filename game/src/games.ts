import RELEASE from "virtual:game-release";
import { adminAccess } from "./composition/adminAccess";
import { browserSettings } from "./composition/browserSettings";
import { campModelsAhead } from "./composition/campModelsAhead";
import { campStyles } from "./composition/campStyles";
import { composeCursor } from "./composition/composeCursor";
import { composeGames } from "./composition/composeGames";
import { composeOptions } from "./composition/composeOptions";
import { askOnceToRecord, canBeRecorded, composePlayRecorder } from "./composition/composePlayRecorder";
import { composeSound } from "./composition/composeSound";
import { campPictureStore } from "./composition/pictureStores";
import { playersGames } from "./composition/playersGames";
import { THEME } from "./composition/theme";
import { dressButtons } from "./composition/uiKits";
import { SessionAccountStatus } from "./infrastructure/account/sessionAccountStatus";
import { FetchedAhead } from "./infrastructure/site/fetchedAhead";
import { fetchFromSite, openPage, pageNavigator, pageRandom } from "./page";
import { CampStyles } from "./presentation/camp/campStyles";
import { markLook } from "./presentation/dom/markLook";
import { domGamesView } from "./presentation/dom/games/domGamesView";
import { PageSurface } from "./presentation/dom/ui/pageSurface";
import { servedAt, siteFiles } from "./siteFiles";

const root = openPage();
// What is asked of the player lies over the page, not among the games.
dressButtons(document.body);

const settings = browserSettings(window);
const options = composeOptions(settings, window.location.search, canBeRecorded(window));
composePlayRecorder(window, options, { release: RELEASE.version });
askOnceToRecord(settings, options, new PageSurface(document.body));
markLook(document.documentElement, options.look);
composeCursor(document, options);
/** The bands here are drawn as they were in camp. */
const styles = new CampStyles(campStyles({ read: (url) => siteFiles.read(url) }, campPictureStore(window, servedAt)), options.look);
const campFiles = (warbandTypeId: string) => campModelsAhead(THEME.warbandTypes, styles.chosen.looks, warbandTypeId).map(servedAt);
const fetchQuietly = (address: string) => window.fetch(address, { priority: "low" }).then((response) => response.arrayBuffer());

// Nothing is played here but the clicks.
composeSound(window, options.sound);

composeGames({
  view: domGamesView(root, styles),
  library: playersGames(fetchFromSite, window),
  navigator: pageNavigator(),
  account: new SessionAccountStatus(fetchFromSite),
  admin: adminAccess(window.location, fetchFromSite),
  headStart: new FetchedAhead(campFiles, fetchQuietly),
  random: pageRandom(),
  start: new URLSearchParams(window.location.search).get("start"),
}).start();
