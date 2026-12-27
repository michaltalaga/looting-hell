import type { OfferedOptions } from "../application/options/playerOptions";
import { boardEngine } from "../presentation/battle/babylon/boardEngine";
import type { PixelLens } from "../presentation/battle/babylon/pixel/pixelLens";
import type { BoardLook } from "../presentation/battle/boardLook";
import type { ModelFiles } from "../presentation/battle/modelCatalogue";
import { modelCatalogue } from "../presentation/battle/modelCatalogue";
import { openingOnBand } from "../presentation/battle/tactics/openingView";
import { TacticsScreen } from "../presentation/battle/tactics/tacticsScreen";
import { OptionsTray } from "../presentation/options/optionsTray";
import type { SplashListener } from "../presentation/sound/splashSounds";
import { browserSplash } from "./browserSplash";
import type { TrialMood } from "./composeTrial";
import { trialLooks } from "./composeTrial";
import { dressBattle } from "./uiKits";

/** The ways a battle in the browser's window can be drawn, in each mood, of the models read from here. `lens`: how the pixel looks see depth, where not as the game's battles do. */
export async function battleLooks(files: ModelFiles, lens?: PixelLens): Promise<Readonly<Record<TrialMood, readonly BoardLook[]>>> {
  return trialLooks({ read: (url) => files.read(url), modelUrl: await modelCatalogue(files) }, openingOnBand(window.innerWidth, window.innerHeight), lens);
}

/** What one battle's screen differs in from another's. */
export interface BattleScreenParts {
  readonly look: BoardLook;
  /** Whose UI kit it wears; without one, the kit that goes with the titles over a battle. */
  readonly warbandTypeId?: string;
  /** The place's name, which the battle opens with. */
  readonly place: string;
  /** What its splashes are heard by. */
  readonly announce: SplashListener;
  /** The options in its bar. */
  readonly options: OfferedOptions;
}

/** The screen a battle is fought on, shown in this element with its titles and its options, whoever fights and whatever for. */
export function battleScreen(host: HTMLElement, { look, warbandTypeId, place, announce, options }: BattleScreenParts): { readonly screen: TacticsScreen; readonly dispose: () => void } {
  dressBattle(host, warbandTypeId);
  const screen = new TacticsScreen(host, boardEngine, look);
  const splash = { ...browserSplash(window), announce };
  screen.openWith({ place, ...splash });
  screen.endWith(splash);
  const tray = new OptionsTray(options);
  screen.offerOptions(tray.element);
  return {
    screen,
    dispose() {
      tray.dispose();
      screen.dispose();
    },
  };
}
