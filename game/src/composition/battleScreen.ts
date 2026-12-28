import type { OfferedOptions } from "../application/view/offeredOptions";
import { babylonCanvases } from "../presentation/battle/babylon/babylonCanvas";
import { webglEngine } from "../presentation/battle/babylon/webglEngine";
import type { BoardLook } from "../presentation/battle/boardLook";
import type { ModelFiles } from "../presentation/battle/modelCatalogue";
import { modelCatalogue } from "../presentation/battle/modelCatalogue";
import { openingOnBand } from "../presentation/battle/tactics/openingView";
import { TacticsScreen } from "../presentation/battle/tactics/tacticsScreen";
import { PageBlows } from "../presentation/dom/battle/blows/pageBlows";
import { PageSurface } from "../presentation/dom/ui/pageSurface";
import { pageView } from "../presentation/dom/ui/pageView";
import { optionsTray } from "../presentation/options/optionsTray";
import type { SplashListener } from "../presentation/sound/splashSounds";
import { browserSplash } from "./browserSplash";
import type { BoardDrawing, Mood } from "./looksByMood";
import { looksByMood } from "./looksByMood";
import { dressBattle } from "./uiKits";

/** The ways a battle in the browser's window can be drawn, in each mood, of the models read from here. `lens`: how the pixel looks see depth, where not as the game's battles do. */
export async function battleLooks(files: ModelFiles, how?: BoardDrawing): Promise<Readonly<Record<Mood, readonly BoardLook[]>>> {
  return looksByMood({ read: (url) => files.read(url), modelUrl: await modelCatalogue(files) }, openingOnBand(window.innerWidth, window.innerHeight), how);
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
  const screen = new TacticsScreen(new PageSurface(host), { seenIn: pageView, drawOn: babylonCanvases(webglEngine), blows: new PageBlows() }, look);
  const splash = { ...browserSplash(window), announce };
  screen.openWith({ place, ...splash });
  screen.endWith(splash);
  screen.offerOptions(optionsTray(options));
  return { screen, dispose: () => screen.dispose() };
}
