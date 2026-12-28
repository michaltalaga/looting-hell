import { browserSettings, tabSettings } from "./composition/browserSettings";
import { composeCursor } from "./composition/composeCursor";
import type { LentToBattles } from "./composition/composeGame";
import { composeGame } from "./composition/composeGame";
import { composeOptions } from "./composition/composeOptions";
import { missionSheets } from "./composition/missionSheets";
import { playersGames } from "./composition/playersGames";
import { battleSplashes, campSounds, composeSound } from "./composition/composeSound";
import { showDice } from "./composition/showDice";
import { ChoiceOption } from "./application/options/choiceOption";
import type { BattleReportSource } from "./domain/ports/battleReportSource";
import type { DebugAccess } from "./domain/ports/debugAccess";
import type { RepeatableRandom } from "./domain/ports/randomSource";
import { onOwnComputer } from "./infrastructure/ownComputer";
import { AdminDebugAccess } from "./infrastructure/account/adminDebugAccess";
import { PresenceTimer } from "./infrastructure/time/presenceTimer";
import { SYSTEM_CLOCK } from "./infrastructure/time/systemClock";
import { LibraryCampaignStore } from "./infrastructure/storage/libraryCampaignStore";
import { fetchFromSite, openPage, pageNavigator, pageRandom } from "./page";
import { ParchmentBoard } from "./presentation/dom/board/parchmentBoard";
import { PaintedMap } from "./presentation/dom/map/paintedMap";
import { TELLING_PACES } from "./presentation/afterBattle/tellingPaces";
import { DomStrategicView } from "./presentation/dom/domStrategicView";
import { servedAt, siteFiles } from "./siteFiles";
import { FUNNEL } from "./themes/lootingHell/hellMap/funnel";
import { MISSION_PICTURES } from "./themes/lootingHell/missionPictures";
import { campStyles } from "./composition/campStyles";
import { campPictureStore } from "./composition/pictureStores";
import { CAMPAIGN_KITS } from "./composition/uiKits";
import { CampStyles } from "./presentation/camp/campStyles";
import { fighterCard } from "./presentation/camp/fighterCard";
import { plainCampScene } from "./presentation/camp/plainCampScene";
import { KeptSeenBand } from "./presentation/camp/road/seenBand";
import { SteeringHint } from "./presentation/camp/steeringHint";
import { markLook } from "./presentation/dom/markLook";
import { afterBattleSounds } from "./presentation/sound/afterBattleSounds";
import { buildingSounds } from "./presentation/sound/buildingSounds";
import { OptionsTray } from "./presentation/options/optionsTray";

/** The setting that keeps how fast what follows a battle is told. */
const PACE_AFTER_BATTLE = "after-battle-pace";

const root = openPage();

const settings = browserSettings(window);
const options = composeOptions(settings, window.location.search);
markLook(document.documentElement, options.look);
const wearCursorOf = composeCursor(document, options);
const sounds = composeSound(window, options.sound);
const splashesOfNext = battleSplashes(sounds);
const library = playersGames(fetchFromSite, window);
const ownComputer = onOwnComputer(window.location);
/** Debug mode (adding gold and the like) is for admin accounts, and for whoever is making the game. */
const debugAccess: DebugAccess = ownComputer ? { allowed: () => Promise.resolve(true) } : new AdminDebugAccess(fetchFromSite);
const navigator = pageNavigator();

/** The code of the battles fought turn by turn, loaded once and then kept. */
const boardBattleCode = () => import("./tacticsOverlay");

/** Missions fought turn by turn. `onReturn` is told when the player is back at camp. */
function boardBattles(random: RepeatableRandom, { injuries, fighterInBattle }: LentToBattles, onReturn: () => void): BattleReportSource {
  const cardOf = (warbandTypeId: string) => (fighterId: string) => {
    const fighter = fighterInBattle(fighterId);
    return fighter && fighterCard(fighter, styles.settingFor(warbandTypeId), { actions: [] });
  };
  return { fight: (roster, encounter) => boardBattleCode().then(({ fightOnBoard }) => fightOnBoard(roster, encounter, { random, options, sounds, announce: splashesOfNext(), injuries, goesBack: ownComputer, cardOf: cardOf(roster.warbandTypeId) })).finally(onReturn) };
}

const styles = new CampStyles(campStyles((url) => siteFiles.read(url), campPictureStore(window, servedAt)), options.look);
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
  void wearCursorOf(campaign.warband.typeId);
  // Only the game run on the developer's own machine has the content editor beside it: a built game has no trace of this.
  const editing = import.meta.env.DEV ? (await import("./localEditing")).localEditing(window) : {};
  const random = pageRandom();
  const heard = campSounds(sounds);
  const enterCamp = () => heard.enter(game.session.state);
  const links = [
    { label: "Main menu", open: () => void game.controller.handle({ type: "toMainMenu" }) },
    { label: "Show statistics", open: () => void game.controller.handle({ type: "showStatistics", of: "campaign" }) },
  ];
  const store = new LibraryCampaignStore(library, gameId, campaign, {
    onFailure: (error) => console.warn("The game couldn't be saved", error),
    // Shows the game as it is now, rather than save over what was played in another tab.
    onPlayedElsewhere: () => window.location.reload(),
  });
  window.addEventListener("pagehide", () => store.leave());
  const drawing = missionSheets(options.look);
  const missions = new ParchmentBoard(MISSION_PICTURES, drawing);
  const game = composeGame({
    view: new DomStrategicView(
      app,
      { styles, standIn: plainCampScene, hear: buildingSounds(sounds, () => performance.now() / 1000), hint: new SteeringHint(settings), dice: showDice(window.navigator), seen: new KeptSeenBand(tabSettings(window), gameId), promptsVillagers: ownComputer, ...editing },
      { missions, map: new PaintedMap(FUNNEL, drawing, missions) },
      CAMPAIGN_KITS,
      { options: [new OptionsTray(options, links).element], announce: afterBattleSounds(sounds), pace: new ChoiceOption(settings, PACE_AFTER_BATTLE, TELLING_PACES) },
    ),
    store,
    random,
    timer: new PresenceTimer(document, SYSTEM_CLOCK),
    boardBattles: (lent) => boardBattles(random, lent, enterCamp),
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
