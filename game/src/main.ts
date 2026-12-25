import KEPT_FILES from "virtual:kept-files";
import { composeGame } from "./composition/composeGame";
import { campSounds, composeSound } from "./composition/composeSound";
import type { BattleReportSource } from "./domain/ports/battleReportSource";
import type { DebugAccess } from "./domain/ports/debugAccess";
import type { RandomSource } from "./domain/ports/randomSource";
import { onOwnComputer } from "./infrastructure/ownComputer";
import { AdminDebugAccess } from "./infrastructure/account/adminDebugAccess";
import { LocationNavigator, PAGE_ADDRESSES } from "./infrastructure/navigation/locationNavigator";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { keptAddresses } from "./infrastructure/site/keptAddresses";
import { CloudGameLibrary } from "./infrastructure/storage/cloudGameLibrary";
import { LibraryCampaignStore } from "./infrastructure/storage/libraryCampaignStore";
import { ParchmentBoard } from "./presentation/dom/board/parchmentBoard";
import { DomStrategicView } from "./presentation/dom/domStrategicView";
import { BundledUiKits } from "./presentation/dom/bundledUiKits";
import { MISSION_PICTURES } from "./themes/lootingHell/missionPictures";
import { UI_KIT_NOTES, UI_KIT_PICTURES } from "./themes/lootingHell/uiKits";
import { CAMP_IN_3D, campSceneToOpen, CAMP_SCENE_SETTING, CAMP_STYLE_SETTING, SETTINGS_PREFIX } from "./composition/campChoice";
import { campStyles } from "./composition/campStyles";
import { bandScene } from "./presentation/camp/bandScene";
import { buildingsScene } from "./presentation/camp/buildingsScene";
import type { CampSceneKind } from "./presentation/camp/campScreen";
import { CampStyles } from "./presentation/camp/campStyles";
import { afterBattleSounds } from "./presentation/sound/afterBattleSounds";
import { SoundTray } from "./presentation/sound/soundTray";
import type { ReadModel } from "./presentation/battle/babylon/modelLibrary";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";
import { KeyValueSettingStore } from "./infrastructure/storage/keyValueSettingStore";

const SEED_RANGE = 4_294_967_296;

/** A seed nobody can guess, for a game that isn't being replayed. */
const freshSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE);

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

/** The views of the camp: the camp itself, then its band and its buildings, each side by side. */
const CAMP_SCENES: readonly CampSceneKind[] = [
  { id: CAMP_IN_3D, name: "Camp", load: (style) => style.camp() },
  { id: "band", name: "Band", load: () => Promise.resolve(bandScene) },
  { id: "buildings", name: "Buildings", load: () => Promise.resolve(buildingsScene) },
];

const servedAt = keptAddresses(KEPT_FILES);
const readModel: ReadModel = (url) => siteModelFiles((address) => fetch(servedAt(address))).read(url);

const settings = new KeyValueSettingStore(window.localStorage, SETTINGS_PREFIX);
const sounds = composeSound(window, settings);
const fetchFromSite = (address: string, init: RequestInit) => window.fetch(address, init);
const library = new CloudGameLibrary(fetchFromSite);
const ownComputer = onOwnComputer(window.location);
/** Debug mode (adding gold and the like) is for admin accounts, and for whoever is making the game. */
const debugAccess: DebugAccess = ownComputer ? { allowed: () => Promise.resolve(true) } : new AdminDebugAccess(fetchFromSite);
const navigator = new LocationNavigator((url) => window.location.assign(url), PAGE_ADDRESSES);

/** Missions fought turn by turn, whose 3D engine loads only when a player first leads their roster into one. `onReturn` is told when the player is back at camp. */
function boardBattles(random: RandomSource, onReturn: () => void): BattleReportSource {
  return { fight: (roster, encounter) => import("./tacticsOverlay").then(({ fightOnBoard }) => fightOnBoard(roster, encounter, random, settings, sounds)).finally(onReturn) };
}

const chosenScene = campSceneToOpen(window.location.search, settings);
/** How the camp is drawn: as `?look=` in the address asks, as in a battle, or as it was last. */
const styles = new CampStyles(campStyles(readModel), { asked: new URLSearchParams(window.location.search).get("look"), last: settings.read(CAMP_STYLE_SETTING), remember: (styleId) => settings.write(CAMP_STYLE_SETTING, styleId) });
// The engine is the camp's largest file: sent for at once, it comes while the game itself is being looked up.
if (chosenScene === CAMP_IN_3D) void styles.chosen.camp();

/** Opens the saved game the address names, or sends the player to their list of games when there is none to open. */
async function openCamp(app: HTMLElement): Promise<void> {
  const gameId = new URLSearchParams(window.location.search).get("game");
  const [campaign, steps, debug] = await Promise.all([
    gameId === null ? null : library.load(gameId).catch(() => null),
    gameId !== null && ownComputer ? library.steps(gameId).catch(() => null) : null,
    debugAccess.allowed(),
  ]);
  if (gameId === null || campaign === null) {
    navigator.open("games");
    return;
  }
  // Only the game run on the developer's own machine has the content editor beside it: a built game has no trace of this.
  const editing = import.meta.env.DEV ? (await import("./localEditing")).localEditing(window) : {};
  const random = new SeededRandom(seedFrom(window.location.search, freshSeed));
  const heard = campSounds(sounds.player);
  const enterCamp = () => heard.enter(game.session.state);
  const game = composeGame({
    view: new DomStrategicView(
      app,
      {
        kinds: CAMP_SCENES,
        chosen: chosenScene,
        remember: (kind) => settings.write(CAMP_SCENE_SETTING, kind),
        fallback: "buildings",
        styles,
        ...editing,
      },
      new ParchmentBoard(MISSION_PICTURES),
      new BundledUiKits(UI_KIT_NOTES, UI_KIT_PICTURES),
      { options: [new SoundTray(sounds.options).element], announce: afterBattleSounds(sounds.player) },
    ),
    store: new LibraryCampaignStore(library, gameId, campaign, {
      onFailure: (error) => console.warn("The game couldn't be saved", error),
      // Shows the game as it is now, rather than save over what was played in another tab.
      onPlayedElsewhere: () => window.location.reload(),
    }),
    random,
    boardBattles: boardBattles(random, enterCamp),
    listeners: [(event) => heard.hear(event)],
    navigator,
    debug,
    // Not for an admin of the live site: only here can a death be undone, by going back.
    givesStatuses: ownComputer,
    ...(steps ? { steps } : {}),
  });
  game.start();
  enterCamp();
}

void openCamp(root);
