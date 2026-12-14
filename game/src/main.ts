import { composeGame } from "./composition/composeGame";
import { KeyValueCampaignStore } from "./infrastructure/storage/keyValueCampaignStore";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { DomStrategicView } from "./presentation/dom/domStrategicView";

const STORAGE_KEY = "looting-hell.campaign";
const SEED_RANGE = 4_294_967_296;

/** A fixed seed from ?seed=123 makes every roll repeatable (used by the end-to-end tests). */
function seedFrom(location: Location): number {
  const fixed = Number(new URLSearchParams(location.search).get("seed"));
  if (Number.isInteger(fixed) && fixed > 0) return fixed;
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE);
}

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

composeGame({
  view: new DomStrategicView(root),
  store: new KeyValueCampaignStore(window.localStorage, STORAGE_KEY),
  random: new SeededRandom(seedFrom(window.location)),
}).start();
