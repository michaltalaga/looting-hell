import RELEASE from "virtual:game-release";
import { ChoiceOption } from "./application/options/choiceOption";
import { tellingSteps } from "./application/playRecord/toldSteps";
import { adminAccess } from "./composition/adminAccess";
import { browserSettings, tabSettings } from "./composition/browserSettings";
import { campStyles } from "./composition/campStyles";
import { composeCursor } from "./composition/composeCursor";
import type { LentToBattles } from "./composition/composeGame";
import { composeGame } from "./composition/composeGame";
import { composeOptions } from "./composition/composeOptions";
import { canBeRecorded, composePlayRecorder } from "./composition/composePlayRecorder";
import { battleSplashes, campSounds, composeSound } from "./composition/composeSound";
import { mapMaker } from "./composition/mapMaker";
import { missionSheets } from "./composition/missionSheets";
import { campPictureStore } from "./composition/pictureStores";
import { PLAIN_VIEWS } from "./composition/plainViews";
import { playersGames } from "./composition/playersGames";
import { showDice, whims } from "./composition/showDice";
import { MISSION_PICTURES, RAID_MAP } from "./composition/theme";
import { CAMPAIGN_KITS } from "./composition/uiKits";
import type { BattleReportSource } from "./domain/ports/battleReportSource";
import type { RepeatableRandom } from "./domain/ports/randomSource";
import { CloudBattleLogs } from "./infrastructure/battleLogs/cloudBattleLogs";
import { LibraryCampaignStore } from "./infrastructure/storage/libraryCampaignStore";
import { PresenceTimer } from "./infrastructure/time/presenceTimer";
import { SYSTEM_CLOCK } from "./infrastructure/time/systemClock";
import { fetchFromSite, openPage, pageNavigator, pageRandom } from "./page";
import { TELLING_PACES } from "./presentation/afterBattle/tellingPaces";
import { allHear } from "./presentation/camp/campMoments";
import { CampStyles } from "./presentation/camp/campStyles";
import { fighterCard } from "./presentation/camp/fighterCard";
import { KeptHoard } from "./presentation/camp/road/hoard";
import { KeptSeenBand } from "./presentation/camp/road/seenBand";
import { SteeringHint } from "./presentation/camp/steeringHint";
import { pageTools } from "./presentation/dom/board/pageTools";
import { ParchmentBoard } from "./presentation/dom/board/parchmentBoard";
import { DomStrategicView } from "./presentation/dom/domStrategicView";
import { leisure } from "./presentation/dom/leisure";
import { MapOver } from "./presentation/dom/map/mapOver";
import { PaintedMap } from "./presentation/dom/map/paintedMap";
import { markLook } from "./presentation/dom/markLook";
import type { OptionsLink } from "./presentation/options/optionsTray";
import { optionsTray } from "./presentation/options/optionsTray";
import { afterBattleSounds } from "./presentation/sound/afterBattleSounds";
import { measuringSounds } from "./presentation/sound/measuringSounds";
import { buildingSounds } from "./presentation/sound/buildingSounds";
import { lootSounds } from "./presentation/sound/lootSounds";
import { servedAt, siteFiles } from "./siteFiles";
import { siteMoves } from "./siteMoves";
import type { FoughtOn } from "./tacticsOverlay";

/** The setting that keeps how fast what follows a battle is told. */
const PACE_AFTER_BATTLE = "after-battle-pace";

const root = openPage();

const settings = browserSettings(window);
const options = composeOptions(settings, window.location.search, canBeRecorded(window));
const recorder = composePlayRecorder(window, options, { release: RELEASE.version });
markLook(document.documentElement, options.look);
const wearCursorOf = composeCursor(document, options);
const sounds = composeSound(window, options.sound);
const splashesOfNext = battleSplashes(sounds);
const library = playersGames(fetchFromSite, window);
const battleLogs = new CloudBattleLogs({ fetch: fetchFromSite, later: (task, ms) => window.setTimeout(task, ms) }, () => crypto.randomUUID());
const navigator = pageNavigator();

/** The code of the battles fought turn by turn, loaded once and then kept. */
const boardBattleCode = () => import("./tacticsOverlay");

/** Missions fought turn by turn. `links`: the ways to another page, for a battle that nothing is lost by leaving. `foughtOn`: what the log of the next one says of it. */
function boardBattles(random: RepeatableRandom, { injuries, goesBack, fighterInBattle }: LentToBattles, links: readonly OptionsLink[], foughtOn: () => FoughtOn): BattleReportSource {
  const cardOf = (warbandTypeId: string) => (fighterId: string) => {
    const fighter = fighterInBattle(fighterId);
    return fighter && fighterCard(fighter, styles.settingFor(warbandTypeId), { actions: [] });
  };
  return { fight: (roster, encounter, opens) => boardBattleCode().then(({ fightOnBoard }) => fightOnBoard(roster, encounter, { opens, random, options, sounds, announce: splashesOfNext(), injuries, goesBack, cardOf: cardOf(roster.warbandTypeId), links, logs: battleLogs, foughtOn: foughtOn() })) };
}

const styles = new CampStyles(campStyles({ read: (url) => siteFiles.read(url), moves: siteMoves }, campPictureStore(window, servedAt)), options.look);
// The engine is the camp's largest file: sent for at once, it comes while the game itself is being looked up.
// The battles' code comes right after, not as a mission starts: on one's own computer a pull may have changed it by then,
// and code of two versions doesn't fit together. Where it can't be had yet, a mission asks for it again.
void styles.chosen.camp().then(boardBattleCode).catch(() => {});

/** Opens the saved game the address names, or sends the player to their list of games when there is none to open. */
async function openCamp(app: HTMLElement): Promise<void> {
  const gameId = new URLSearchParams(window.location.search).get("game");
  const admin = adminAccess(window.location, fetchFromSite).isAdmin();
  const [campaign, isAdmin, steps] = await Promise.all([
    gameId === null ? null : library.load(gameId).catch(() => null),
    admin,
    // Only an admin goes back to them, so nobody else waits for them.
    admin.then((mayGoBack) => (mayGoBack && gameId !== null ? library.steps(gameId).catch(() => null) : null)),
  ]);
  if (gameId === null || campaign === null) {
    navigator.open("games");
    return;
  }
  void wearCursorOf(campaign.warband.typeId);
  recorder.about({ gameId, warband: campaign.warband.typeId, byAdmin: isAdmin });
  // Only the game run on the developer's own machine has the content editor beside it: a built game has no trace of this.
  const editing = import.meta.env.DEV && isAdmin ? (await import("./localEditing")).localEditing(window) : {};
  const random = pageRandom();
  const heard = campSounds(sounds);
  const toMainMenu = { label: "Main menu", open: () => void game.controller.handle({ type: "toMainMenu" }) };
  const links = [
    toMainMenu,
    { label: "Show statistics", open: () => void game.controller.handle({ type: "showStatistics", of: "campaign" }) },
  ];
  const store = new LibraryCampaignStore(library, gameId, campaign, {
    onFailure: (error) => console.warn("The game couldn't be saved", error),
    // Shows the game as it is now, rather than save over what was played in another tab.
    onPlayedElsewhere: () => window.location.reload(),
  });
  window.addEventListener("pagehide", () => {
    store.leave();
    battleLogs.leave();
  });
  const foughtOn = (): FoughtOn => ({ release: RELEASE.version, gameId, number: game.session.state.warband.battlesPlayed + 1, byAdmin: isAdmin, window: { width: window.innerWidth, height: window.innerHeight } });
  const paints = pageTools();
  const drawing = missionSheets(options.look, paints);
  const missions = new ParchmentBoard(MISSION_PICTURES, drawing);
  const game = composeGame({
    view: new DomStrategicView(
      app,
      { styles, standIns: PLAIN_VIEWS, hear: allHear(buildingSounds(sounds, () => performance.now() / 1000), lootSounds(sounds)), hint: new SteeringHint(settings), dice: showDice(window.navigator), leisure, seen: new KeptSeenBand(tabSettings(window), gameId), stray: new KeptHoard(settings, gameId), ...editing },
      { missions, map: new MapOver(new PaintedMap(RAID_MAP, drawing, missions, ...mapMaker(window, paints, sounds))) },
      CAMPAIGN_KITS,
      { options: [optionsTray(options, links)], announce: afterBattleSounds(sounds), measuring: measuringSounds(sounds), pace: new ChoiceOption(settings, PACE_AFTER_BATTLE, TELLING_PACES) },
    ),
    store,
    random,
    whims: whims(window.navigator),
    timer: new PresenceTimer(document, SYSTEM_CLOCK),
    boardBattles: (lent) => boardBattles(random, lent, [toMainMenu], foughtOn),
    onBetweenFights: () => heard.enter(game.session.state),
    onBattleFailure: (error) => console.error("Something went wrong with a battle", error),
    listeners: [(event) => heard.hear(event), tellingSteps(recorder)],
    navigator,
    isAdmin,
    ...(steps ? { steps } : {}),
  });
  game.start();
}

void openCamp(root);
