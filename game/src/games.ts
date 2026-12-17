import { composeGames } from "./composition/composeGames";
import { SessionAccountStatus } from "./infrastructure/account/sessionAccountStatus";
import { LocationNavigator, PAGE_ADDRESSES } from "./infrastructure/navigation/locationNavigator";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { CloudGameLibrary } from "./infrastructure/storage/cloudGameLibrary";
import { DomGamesView } from "./presentation/games/domGamesView";

const SEED_RANGE = 4_294_967_296;

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

const fetchFromSite = (address: string, init: RequestInit) => window.fetch(address, init);

composeGames({
  view: new DomGamesView(root),
  library: new CloudGameLibrary(fetchFromSite),
  navigator: new LocationNavigator((url) => window.location.assign(url), PAGE_ADDRESSES),
  account: new SessionAccountStatus(fetchFromSite),
  random: new SeededRandom(seedFrom(window.location.search, () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE))),
}).start();
