import { LocationNavigator, PAGE_ADDRESSES } from "./infrastructure/navigation/locationNavigator";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { noDragging } from "./presentation/dom/noDragging";
import { noPageZoom } from "./presentation/dom/noPageZoom";
import { gameTips } from "./presentation/dom/tooltip/gameTips";
import { Tooltip } from "./presentation/dom/tooltip/tooltip";

/** What every page of the game starts with. Each page's own file puts it together with the rest. */

const SEED_RANGE = 4_294_967_296;

/** Fetches from the site as it is asked to, such as a player's games. */
export const fetchFromSite = (address: string, init: RequestInit): Promise<Response> => window.fetch(address, init);

/** The element that the game is shown in, on a page that nothing can be dragged off, no wheel makes larger and the browser shows no hover texts of its own on, as it could a web page. */
export function openPage(): HTMLElement {
  const root = document.getElementById("app");
  if (!root) throw new Error("The page has no #app element");
  noDragging(document);
  noPageZoom(document);
  new Tooltip(document, gameTips);
  return root;
}

/** Leads to the game's other pages. */
export const pageNavigator = (): LocationNavigator => new LocationNavigator((url) => window.location.assign(url), PAGE_ADDRESSES);

/** Rolls by the seed that the page's address names, or else by one that nobody can guess. */
export function pageRandom(): SeededRandom {
  const fresh = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE);
  return new SeededRandom(seedFrom(window.location.search, fresh));
}
