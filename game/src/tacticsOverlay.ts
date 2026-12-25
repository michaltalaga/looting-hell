import KEPT_FILES from "virtual:kept-files";
import type { PickedInjury } from "./application/debug/endByHand";
import { FIRST_TRIAL_LOOK, trialLooks } from "./composition/composeTrial";
import { composeTactics } from "./composition/composeTactics";
import type { PlayerOptions } from "./application/options/playerOptions";
import type { SoundPlayer } from "./application/sound/soundPlayer";
import { battleSplashes, hearBattle } from "./composition/composeSound";
import type { BattleEncounter } from "./domain/contracts/battleEncounter";
import type { BattleReadyRoster } from "./domain/contracts/battleReadyRoster";
import type { BattleReport } from "./domain/contracts/battleReport";
import type { RepeatableRandom } from "./domain/ports/randomSource";
import type { SettingStore } from "./domain/ports/settingStore";
import { keptAddresses } from "./infrastructure/site/keptAddresses";
import { boardEngine } from "./presentation/battle/babylon/boardEngine";
import { modelCatalogue } from "./presentation/battle/modelCatalogue";
import { browserSplash } from "./composition/browserSplash";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";
import { startingStyle } from "./presentation/battle/stylePicker";
import { openingOnBand } from "./presentation/battle/tactics/openingView";
import { TacticsScreen } from "./presentation/battle/tactics/tacticsScreen";
import { OptionsTray } from "./presentation/options/optionsTray";

/** The setting that keeps how a mission was drawn last; `?look=` in the address asks for a look. */
const MISSION_LOOK_SETTING = "mission-look";

/** What the camp lends a mission fought over it. */
export interface MissionHost {
  readonly random: RepeatableRandom;
  readonly settings: SettingStore;
  readonly options: PlayerOptions;
  readonly sounds: SoundPlayer;
  /** What to pick from for whoever falls, for a player who may end the battle as they like; null for anyone else. */
  readonly injuries: readonly PickedInjury[] | null;
  /** Whether the player may go back to earlier moments of the battle. */
  readonly goesBack: boolean;
}

/**
 * A mission fought turn by turn on the hex board, opened over the camp: loaded only when a player leads their
 * roster onto it, since it brings the 3D engine. It is drawn in the trial battle's grimdark looks, ordinary 3D until the
 * player chooses another. Resolves with the battle's report once the player leaves the field.
 */
export async function fightOnBoard(roster: BattleReadyRoster, encounter: BattleEncounter | undefined, { random, settings, options, sounds, injuries, goesBack }: MissionHost): Promise<BattleReport> {
  const servedAt = keptAddresses(KEPT_FILES);
  const files = siteModelFiles((url) => fetch(servedAt(url)));
  const looks = trialLooks({ read: (url) => files.read(url), modelUrl: await modelCatalogue(files) }, openingOnBand(window.innerWidth, window.innerHeight)).grimdark;
  const look = startingStyle(looks, new URLSearchParams(window.location.search).get("look"), settings.read(MISSION_LOOK_SETTING) ?? FIRST_TRIAL_LOOK);
  const host = document.body.appendChild(document.createElement("div"));
  const screen = new TacticsScreen(host, boardEngine, look);
  screen.offerLooks(looks, (id) => settings.write(MISSION_LOOK_SETTING, id));
  const splash = { ...browserSplash(window), announce: battleSplashes(sounds) };
  screen.openWith({ place: encounter?.name ?? "", ...splash });
  screen.endWith(splash);
  const tray = new OptionsTray(options);
  screen.offerOptions(tray.element);
  return new Promise((resolve) => {
    const tactics = composeTactics({
      roster,
      ...(encounter ? { encounter } : {}),
      view: screen,
      random,
      pace: () => options.pace.chosen,
      injuries,
      goesBack,
      finish: (report) => {
        stop();
        stopSounds();
        tray.dispose();
        screen.dispose();
        host.remove();
        resolve(report);
      },
    });
    const stopSounds = hearBattle(screen, tactics, sounds);
    const stop = tactics.battle.start();
  });
}
