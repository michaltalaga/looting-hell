import { composeGame } from "./composition/composeGame";
import { LocationNavigator, PAGE_ADDRESSES } from "./infrastructure/navigation/locationNavigator";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { CloudGameLibrary } from "./infrastructure/storage/cloudGameLibrary";
import { LibraryCampaignStore } from "./infrastructure/storage/libraryCampaignStore";
import { DomStrategicView } from "./presentation/dom/domStrategicView";
import { BundledUiKits } from "./presentation/dom/bundledUiKits";
import { UI_KIT_NOTES, UI_KIT_PICTURES } from "./themes/lootingHell/uiKits";

const SEED_RANGE = 4_294_967_296;

/** A seed nobody can guess, for a game that isn't being replayed. */
const freshSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE);

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

const library = new CloudGameLibrary((address, init) => window.fetch(address, init));
const navigator = new LocationNavigator((url) => window.location.assign(url), PAGE_ADDRESSES);

/** Opens the saved game the address names, or sends the player to their list of games when there is none to open. */
async function openCamp(app: HTMLElement): Promise<void> {
  const gameId = new URLSearchParams(window.location.search).get("game");
  const campaign = gameId === null ? null : await library.load(gameId).catch(() => null);
  if (gameId === null || campaign === null) {
    navigator.open("games");
    return;
  }
  composeGame({
    view: new DomStrategicView(app, new BundledUiKits(UI_KIT_NOTES, UI_KIT_PICTURES)),
    store: new LibraryCampaignStore(library, gameId, campaign, (error) => console.warn("The game couldn't be saved", error)),
    random: new SeededRandom(seedFrom(window.location.search, freshSeed)),
    navigator,
  }).start();
}

void openCamp(root);
