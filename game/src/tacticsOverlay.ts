import KEPT_FILES from "virtual:kept-files";
import type { PickedInjury } from "./application/debug/endByHand";
import { boardLookIn } from "./composition/boardLooks";
import { trialLooks } from "./composition/composeTrial";
import { composeTactics } from "./composition/composeTactics";
import { dressBattle } from "./composition/dressBattle";
import type { PlayerOptions } from "./application/options/playerOptions";
import type { SoundPlayer } from "./application/sound/soundPlayer";
import { hearBattle } from "./composition/composeSound";
import type { BattleEncounter } from "./domain/contracts/battleEncounter";
import type { BattleReadyRoster } from "./domain/contracts/battleReadyRoster";
import type { BattleReport } from "./domain/contracts/battleReport";
import type { RepeatableRandom } from "./domain/ports/randomSource";
import { keptAddresses } from "./infrastructure/site/keptAddresses";
import { boardEngine } from "./presentation/battle/babylon/boardEngine";
import { modelCatalogue } from "./presentation/battle/modelCatalogue";
import { browserSplash } from "./composition/browserSplash";
import { siteModelFiles } from "./presentation/battle/siteModelFiles";
import { openingOnBand } from "./presentation/battle/tactics/openingView";
import { TacticsScreen } from "./presentation/battle/tactics/tacticsScreen";
import { OptionsTray } from "./presentation/options/optionsTray";
import type { SplashListener } from "./presentation/sound/splashSounds";

/** What the camp lends a mission fought over it. */
export interface MissionHost {
  readonly random: RepeatableRandom;
  readonly options: PlayerOptions;
  readonly sounds: SoundPlayer;
  /** What this battle's splashes are heard by. */
  readonly announce: SplashListener;
  /** What to pick from for whoever falls, for a player who may end the battle as they like; null for anyone else. */
  readonly injuries: readonly PickedInjury[] | null;
  /** Whether the player may go back to earlier moments of the battle. */
  readonly goesBack: boolean;
}

/**
 * A mission fought turn by turn on the hex board, opened over the camp. It is drawn in the game's look, as the trial battle
 * draws it grimdark, and changes with it. Resolves with the battle's report once the player leaves the field.
 */
export async function fightOnBoard(roster: BattleReadyRoster, encounter: BattleEncounter | undefined, { random, options, sounds, announce, injuries, goesBack }: MissionHost): Promise<BattleReport> {
  const servedAt = keptAddresses(KEPT_FILES);
  const files = siteModelFiles((url) => fetch(servedAt(url)));
  const looks = trialLooks({ read: (url) => files.read(url), modelUrl: await modelCatalogue(files) }, openingOnBand(window.innerWidth, window.innerHeight)).grimdark;
  const host = document.body.appendChild(document.createElement("div"));
  dressBattle(host, roster.warbandTypeId);
  const screen = new TacticsScreen(host, boardEngine, boardLookIn(looks, options.look.chosen));
  const stopLook = options.look.listen((chosen) => screen.wear(boardLookIn(looks, chosen)));
  const splash = { ...browserSplash(window), announce };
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
        stopLook();
        screen.dispose();
        host.remove();
        resolve(report);
      },
    });
    const stopSounds = hearBattle(screen, tactics, sounds);
    const stop = tactics.battle.start();
  });
}
