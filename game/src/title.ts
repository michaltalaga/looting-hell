import RELEASE from "virtual:game-release";
import { browserSettings } from "./composition/browserSettings";
import { composeCursor } from "./composition/composeCursor";
import { composeOptions } from "./composition/composeOptions";
import { canBeRecorded, composePlayRecorder } from "./composition/composePlayRecorder";
import { composeSound } from "./composition/composeSound";
import { composeTitle, TITLE_STYLES } from "./composition/composeTitle";
import { dressButtons } from "./composition/uiKits";
import { SessionAccountStatus } from "./infrastructure/account/sessionAccountStatus";
import { fetchFromSite, openPage, pageNavigator, pageRandom } from "./page";
import { prefersStillness } from "./presentation/dom/prefersStillness";
import { DomTitleView } from "./presentation/dom/title/domTitleView";
import { PageSurface } from "./presentation/dom/ui/pageSurface";
import { OptionsDialog } from "./presentation/options/optionsDialog";

const root = openPage();
// Its options lie over the page, not in the title screen.
dressButtons(document.body);

const search = new URLSearchParams(window.location.search);
const view = new DomTitleView(root, TITLE_STYLES, {
  random: pageRandom(),
  frames: { next: (callback) => window.requestAnimationFrame(callback) },
  still: prefersStillness(window),
});

const settings = browserSettings(window);
const options = composeOptions(settings, "", canBeRecorded(window));
composePlayRecorder(window, options, { release: RELEASE.version });
composeCursor(document, options);
composeSound(window, options.sound);

composeTitle({
  view,
  settings,
  navigator: pageNavigator(),
  account: new SessionAccountStatus(fetchFromSite),
  options: new OptionsDialog(new PageSurface(document.body), options),
  release: RELEASE,
  requestedStyle: search.get("style"),
}).start();
