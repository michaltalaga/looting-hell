import KEPT_FILES from "virtual:kept-files";
import type { PickedInjury } from "./application/debug/endByHand";
import { boardLookIn } from "./composition/boardLooks";
import { trialLooks } from "./composition/composeTrial";
import { composeTactics } from "./composition/composeTactics";
import { dressBattle } from "./composition/uiKits";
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
 * draws it grimdark, and changes with it. Resolves with the battle's report once the player leaves the field; one that can't
 * start leaves nothing lying over the camp.
 */
export async function fightOnBoard(roster: BattleReadyRoster, encounter: BattleEncounter | undefined, { random, options, sounds, announce, injuries, goesBack }: MissionHost): Promise<BattleReport> {
  const servedAt = keptAddresses(KEPT_FILES);
  const files = siteModelFiles((url) => fetch(servedAt(url)));
  const looks = trialLooks({ read: (url) => files.read(url), modelUrl: await modelCatalogue(files) }, openingOnBand(window.innerWidth, window.innerHeight)).grimdark;
  /** What to put away as the battle is left, in the order it was set up. */
  const setUp: (() => void)[] = [];
  const leave = () => setUp.reverse().forEach((putAway) => putAway());
  try {
    const host = document.body.appendChild(document.createElement("div"));
    setUp.push(() => host.remove());
    dressBattle(host, roster.warbandTypeId);
    const screen = new TacticsScreen(host, boardEngine, boardLookIn(looks, options.look.chosen));
    setUp.push(() => screen.dispose());
    setUp.push(options.look.listen((chosen) => screen.wear(boardLookIn(looks, chosen))));
    const splash = { ...browserSplash(window), announce };
    screen.openWith({ place: encounter?.name ?? "", ...splash });
    screen.endWith(splash);
    const tray = new OptionsTray(options);
    setUp.push(() => tray.dispose());
    screen.offerOptions(tray.element);
    return await new Promise((resolve) => {
      const tactics = composeTactics({
        roster,
        ...(encounter ? { encounter } : {}),
        view: screen,
        random,
        pace: () => options.pace.chosen,
        injuries,
        goesBack,
        finish: resolve,
      });
      setUp.push(hearBattle(screen, tactics, sounds));
      setUp.push(tactics.battle.start());
    });
  } finally {
    leave();
  }
}
