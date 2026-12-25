import KEPT_FILES from "virtual:kept-files";
import { composeGame } from "./composition/composeGame";
import { composeOptions } from "./composition/composeOptions";
import { campSounds, composeSound } from "./composition/composeSound";
import type { PickedInjury } from "./application/debug/endByHand";
import type { BattleReportSource } from "./domain/ports/battleReportSource";
import type { DebugAccess } from "./domain/ports/debugAccess";
import type { RepeatableRandom } from "./domain/ports/randomSource";
import { onOwnComputer } from "./infrastructure/ownComputer";
import { AdminDebugAccess } from "./infrastructure/account/adminDebugAccess";
import { LocationNavigator, PAGE_ADDRESSES } from "./infrastructure/navigation/locationNavigator";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { PresenceTimer } from "./infrastructure/time/presenceTimer";
import { SYSTEM_CLOCK } from "./infrastructure/time/systemClock";
import { keptAddresses } from "./infrastructure/site/keptAddresses";
import { CloudGameLibrary } from "./infrastructure/storage/cloudGameLibrary";
import { LibraryCampaignStore } from "./infrastructure/storage/libraryCampaignStore";
import { ParchmentBoard } from "./presentation/dom/board/parchmentBoard";
import { DomStrategicView } from "./presentation/dom/domStrategicView";
import { BundledUiKits } from "./presentation/dom/bundledUiKits";
import { MISSION_PICTURES } from "./themes/lootingHell/missionPictures";
import { UI_KIT_NOTES, UI_KIT_PICTURES } from "./themes/lootingHell/uiKits";
import { campStylesToOpen, SETTINGS_PREFIX } from "./composition/campChoice";
import { plainCampScene } from "./presentation/camp/plainCampScene";
import { noDragging } from "./presentation/dom/noDragging";
import { afterBattleSounds } from "./presentation/sound/afterBattleSounds";
import { OptionsTray } from "./presentation/options/optionsTray";
import type { ReadModel } from "./presentation/battle/babylon/modelLibrary";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";
import { KeyValueSettingStore } from "./infrastructure/storage/keyValueSettingStore";

const SEED_RANGE = 4_294_967_296;

/** A seed nobody can guess, for a game that isn't being replayed. */
const freshSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE);

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
noDragging(document);

const servedAt = keptAddresses(KEPT_FILES);
const readModel: ReadModel = (url) => siteModelFiles((address) => fetch(servedAt(address))).read(url);

const settings = new KeyValueSettingStore(window.localStorage, SETTINGS_PREFIX);
const options = composeOptions(settings);
const sounds = composeSound(window, options.sound);
const fetchFromSite = (address: string, init: RequestInit) => window.fetch(address, init);
const library = new CloudGameLibrary(fetchFromSite);
const ownComputer = onOwnComputer(window.location);
/** Debug mode (adding gold and the like) is for admin accounts, and for whoever is making the game. */
const debugAccess: DebugAccess = ownComputer ? { allowed: () => Promise.resolve(true) } : new AdminDebugAccess(fetchFromSite);
const navigator = new LocationNavigator((url) => window.location.assign(url), PAGE_ADDRESSES);

/** The code of the battles fought turn by turn, loaded once and then kept. */
const boardBattleCode = () => import("./tacticsOverlay");

/** Missions fought turn by turn. `onReturn` is told when the player is back at camp. */
function boardBattles(random: RepeatableRandom, injuries: readonly PickedInjury[] | null, onReturn: () => void): BattleReportSource {
  return { fight: (roster, encounter) => boardBattleCode().then(({ fightOnBoard }) => fightOnBoard(roster, encounter, { random, settings, options, sounds, injuries, goesBack: ownComputer })).finally(onReturn) };
}

const styles = campStylesToOpen(window.location.search, settings, readModel);
// The engine is the camp's largest file: sent for at once, it comes while the game itself is being looked up.
// The battles' code comes right after, not as a mission starts: on one's own computer a pull may have changed it by then,
// and code of two versions doesn't fit together. Where it can't be had yet, a mission asks for it again.
void styles.chosen.camp().then(boardBattleCode).catch(() => {});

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
  const heard = campSounds(sounds);
  const enterCamp = () => heard.enter(game.session.state);
  const showStatistics = () => void game.controller.handle({ type: "showStatistics", of: "campaign" });
  const game = composeGame({
    view: new DomStrategicView(
      app,
      { styles, standIn: plainCampScene, ...editing },
      new ParchmentBoard(MISSION_PICTURES),
      new BundledUiKits(UI_KIT_NOTES, UI_KIT_PICTURES),
      { options: [new OptionsTray(options, [{ label: "Show statistics", open: showStatistics }]).element], announce: afterBattleSounds(sounds) },
    ),
    store: new LibraryCampaignStore(library, gameId, campaign, {
      onFailure: (error) => console.warn("The game couldn't be saved", error),
      // Shows the game as it is now, rather than save over what was played in another tab.
      onPlayedElsewhere: () => window.location.reload(),
    }),
    random,
    timer: new PresenceTimer(document, SYSTEM_CLOCK),
    boardBattles: (injuries) => boardBattles(random, injuries, enterCamp),
    onBattleFailure: (error) => console.error("The battle couldn't be fought", error),
    listeners: [(event) => heard.hear(event)],
    navigator,
    debug,
    // Not for an admin of the live site: only here can a death be undone, by going back.
    decidesFates: ownComputer,
    ...(steps ? { steps } : {}),
  });
  game.start();
  enterCamp();
}

void openCamp(root);
