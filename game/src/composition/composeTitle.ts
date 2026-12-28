import type { GameRelease } from "../application/title/gameRelease";
import { TitleController } from "../application/title/titleController";
import type { OptionsView, TitleView } from "../application/view/titleView";
import type { AccountStatus } from "../domain/ports/accountStatus";
import type { PageNavigator } from "../domain/ports/pageNavigator";
import type { SettingStore } from "../domain/ports/settingStore";
import { CARTOON } from "../presentation/dom/title/styles/cartoon";
import { EMBLEM } from "../presentation/dom/title/styles/emblem";
import { MANUSCRIPT } from "../presentation/dom/title/styles/manuscript";
import { MOLTEN_GOLD } from "../presentation/dom/title/styles/molten";
import { OIL_PAINTING } from "../presentation/dom/title/styles/painting";
import { WOODCUT } from "../presentation/dom/title/styles/woodcut";
import type { TitleStyle } from "../presentation/dom/title/titleStyle";

/** Every title screen the game has, in the order its menu turns through them. The first is shown until one is picked. */
export const TITLE_STYLES: readonly TitleStyle[] = [WOODCUT, MANUSCRIPT, MOLTEN_GOLD, OIL_PAINTING, CARTOON, EMBLEM];

/** What only the host can give the title screen: where to draw, where to keep the choice, how to open a page and the options, who is signed in, and which release of the game it is. */
export interface TitleHost {
  readonly view: TitleView;
  readonly settings: SettingStore;
  readonly navigator: PageNavigator;
  readonly account: AccountStatus;
  readonly options: OptionsView;
  readonly release: GameRelease;
  /** A title screen asked for by its id, such as ?style=cartoon in the address. */
  readonly requestedStyle?: string | null;
  readonly styles?: readonly TitleStyle[];
}

/** The title screen's composition root. */
export function composeTitle(host: TitleHost): TitleController {
  return new TitleController({
    view: host.view,
    styles: host.styles ?? TITLE_STYLES,
    settings: host.settings,
    navigator: host.navigator,
    account: host.account,
    options: host.options,
    release: host.release,
    requestedStyle: host.requestedStyle ?? null,
  });
}
