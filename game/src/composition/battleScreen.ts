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
import type { OptionsLink } from "../presentation/options/optionsTray";
import { optionsTray } from "../presentation/options/optionsTray";
import type { MoveSource } from "../presentation/figures/moves/recordedMove";
import type { SplashListener } from "../presentation/sound/splashSounds";
import { browserSplash } from "./browserSplash";
import type { BoardDrawing, Mood } from "./looksByMood";
import { looksByMood } from "./looksByMood";
import { dressBattle } from "./uiKits";

/** The ways a battle in the browser's window can be drawn, in each mood, of the models read from here and moved as `moves` has them. `how`: what isn't drawn as the game's battles are. */
export async function battleLooks(files: ModelFiles, moves: MoveSource, how?: BoardDrawing): Promise<Readonly<Record<Mood, readonly BoardLook[]>>> {
  return looksByMood({ read: (url) => files.read(url), modelUrl: await modelCatalogue(files), moves }, openingOnBand(window.innerWidth, window.innerHeight), how);
}

/** What one battle's screen differs in from another's. */
export interface BattleScreenParts {
  readonly look: BoardLook;
  /** Whose UI kit it wears; without one, the kit that goes with the titles over a battle. */
  readonly warbandTypeId?: string;
  /** The place's name, which the battle opens with. */
  readonly place: string;
  /** Why things are there as they are, told with it. */
  readonly premise?: string | undefined;
  /** What its splashes are heard by. */
  readonly announce: SplashListener;
  /** The options in its bar. */
  readonly options: OfferedOptions;
  /** What else is opened from there. */
  readonly links?: readonly OptionsLink[];
  /** When the battle opens; until then it is made ready out of sight. At once, unless said. */
  readonly opens?: Promise<void> | undefined;
}

/** The screen a battle is fought on, shown in this element with its titles and its options, whoever fights and whatever for. */
export function battleScreen(host: HTMLElement, { look, warbandTypeId, place, premise, announce, options, opens, links }: BattleScreenParts): { readonly screen: TacticsScreen; readonly dispose: () => void } {
  dressBattle(host, warbandTypeId);
  const screen = new TacticsScreen(new PageSurface(host), { seenIn: pageView, drawOn: babylonCanvases(webglEngine), blows: new PageBlows() }, look);
  const splash = { ...browserSplash(window), announce };
  screen.openWith({ place, ...(premise ? { premise } : {}), ...splash }, opens);
  screen.endWith(splash);
  screen.offerOptions(optionsTray(options, links));
  return { screen, dispose: () => screen.dispose() };
}
