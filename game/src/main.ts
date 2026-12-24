import { composeGame } from "./composition/composeGame";
import type { BattleReportSource } from "./domain/ports/battleReportSource";
import type { DebugAccess } from "./domain/ports/debugAccess";
import type { RandomSource } from "./domain/ports/randomSource";
import { AdminDebugAccess } from "./infrastructure/account/adminDebugAccess";
import { LocationNavigator, PAGE_ADDRESSES } from "./infrastructure/navigation/locationNavigator";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { CloudGameLibrary } from "./infrastructure/storage/cloudGameLibrary";
import { LibraryCampaignStore } from "./infrastructure/storage/libraryCampaignStore";
import { DomStrategicView } from "./presentation/dom/domStrategicView";
import { BundledUiKits } from "./presentation/dom/bundledUiKits";
import { UI_KIT_NOTES, UI_KIT_PICTURES } from "./themes/lootingHell/uiKits";
import { CAMP_MODELS, CAMP_NOTES, CAMP_PICTURES } from "./themes/lootingHell/camps";
import { BundledCampArt } from "./presentation/camp/bundledCampArt";
import { HORSESHOE_PLANNER } from "./presentation/camp/campPlan";
import type { CampSceneKind } from "./presentation/camp/campScreen";
import { paintedCampScene } from "./presentation/camp/paintedCampScene";
import { cardsCampScene } from "./presentation/camp/cardsCampScene";
import { KeyValueSettingStore } from "./infrastructure/storage/keyValueSettingStore";

const SEED_RANGE = 4_294_967_296;

/** A seed nobody can guess, for a game that isn't being replayed. */
const freshSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE);

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

const SETTINGS_PREFIX = "looting-hell.";
/** The setting that keeps how the camp was drawn last; `?camp=` in the address asks for one. */
const CAMP_SCENE_SETTING = "camp-scene";

/** How the camp may be drawn: building cards first, then painted; the 3D camp loads its engine only when chosen. */
const CAMP_SCENES: readonly CampSceneKind[] = [
  { id: "cards", name: "Cards", load: () => Promise.resolve(cardsCampScene) },
  { id: "painted", name: "Painted", load: () => Promise.resolve(paintedCampScene) },
  {
    id: "3d",
    name: "3D",
    load: () => import("./presentation/camp/babylon/webglCampScene").then(({ webglCampScene }) => webglCampScene(readModel)),
  },
];

async function readModel(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

const settings = new KeyValueSettingStore(window.localStorage, SETTINGS_PREFIX);
const fetchFromSite = (address: string, init: RequestInit) => window.fetch(address, init);
const library = new CloudGameLibrary(fetchFromSite);
/** Debug mode (adding gold and the like) is for admin accounts. */
const debugAccess: DebugAccess = new AdminDebugAccess(fetchFromSite);
const navigator = new LocationNavigator((url) => window.location.assign(url), PAGE_ADDRESSES);

/** Missions fought turn by turn, whose 3D engine loads only when a player first leads their roster into one. */
function boardBattles(random: RandomSource): BattleReportSource {
  return { fight: (roster, encounter) => import("./tacticsOverlay").then(({ fightOnBoard }) => fightOnBoard(roster, encounter, random, settings)) };
}

/** Opens the saved game the address names, or sends the player to their list of games when there is none to open. */
async function openCamp(app: HTMLElement): Promise<void> {
  const gameId = new URLSearchParams(window.location.search).get("game");
  const [campaign, debug] = await Promise.all([gameId === null ? null : library.load(gameId).catch(() => null), debugAccess.allowed()]);
  if (gameId === null || campaign === null) {
    navigator.open("games");
    return;
  }
  const random = new SeededRandom(seedFrom(window.location.search, freshSeed));
  composeGame({
    view: new DomStrategicView(app, {
      kinds: CAMP_SCENES,
      chosen: new URLSearchParams(window.location.search).get("camp") ?? settings.read(CAMP_SCENE_SETTING) ?? "cards",
      remember: (kind) => settings.write(CAMP_SCENE_SETTING, kind),
      arts: new BundledCampArt({ notes: CAMP_NOTES, pictures: CAMP_PICTURES, models: CAMP_MODELS }),
      planner: HORSESHOE_PLANNER,
    }, new BundledUiKits(UI_KIT_NOTES, UI_KIT_PICTURES)),
    store: new LibraryCampaignStore(library, gameId, campaign, (error) => console.warn("The game couldn't be saved", error)),
    random,
    boardBattles: boardBattles(random),
    navigator,
    debug,
  }).start();
}

void openCamp(root);
