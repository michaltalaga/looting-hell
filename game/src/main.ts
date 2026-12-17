import { composeGame } from "./composition/composeGame";
import { KeyValueCampaignStore } from "./infrastructure/storage/keyValueCampaignStore";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { DomStrategicView } from "./presentation/dom/domStrategicView";
import { BundledUiKits } from "./presentation/dom/bundledUiKits";
import { UI_KIT_NOTES, UI_KIT_PICTURES } from "./themes/lootingHell/uiKits";

const STORAGE_KEY = "looting-hell.campaign";
const SEED_RANGE = 4_294_967_296;

/** A seed nobody can guess, for a game that isn't being replayed. */
const freshSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE);

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

composeGame({
  view: new DomStrategicView(root, new BundledUiKits(UI_KIT_NOTES, UI_KIT_PICTURES)),
  store: new KeyValueCampaignStore(window.localStorage, STORAGE_KEY),
  random: new SeededRandom(seedFrom(window.location.search, freshSeed)),
}).start();
