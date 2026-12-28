import { GamesController } from "../application/games/gamesController";
import type { GamesView } from "../application/games/gamesView";
import type { Theme } from "../domain/model/theme";
import type { AccountStatus } from "../domain/ports/accountStatus";
import type { AdminAccess } from "../domain/ports/adminAccess";
import type { CampHeadStart } from "../domain/ports/campHeadStart";
import type { GameLibrary } from "../domain/ports/gameLibrary";
import type { PageNavigator } from "../domain/ports/pageNavigator";
import type { RandomSource } from "../domain/ports/randomSource";
import { READY_BAND } from "../rules/starts/bandStarts";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";
import { adminOptions } from "./adminOptions";
import { campaignContext } from "./composeGame";

/** What only the host can give the games screen: where to draw, where the games are kept, how to open a page, who is signed in and whether that is an admin, and randomness for a new game. */
export interface GamesHost {
  readonly view: GamesView;
  readonly library: GameLibrary;
  readonly navigator: PageNavigator;
  readonly account: AccountStatus;
  readonly admin: AdminAccess;
  readonly random: RandomSource;
  /** Gets the camp likely opened next ready; defaults to leaving that until it is opened. */
  readonly headStart?: CampHeadStart;
  /** Defaults to the looting Hell theme. */
  readonly theme?: Theme;
}

const NO_HEAD_START: CampHeadStart = { begin: () => undefined };

/** The games screen's composition root. */
export function composeGames(host: GamesHost): GamesController {
  return new GamesController({
    view: host.view,
    library: host.library,
    navigator: host.navigator,
    account: host.account,
    headStart: host.headStart ?? NO_HEAD_START,
    context: campaignContext(host.theme ?? LOOTING_HELL, host.random),
    usualStart: READY_BAND,
    starts: async () => adminOptions(await host.admin.isAdmin()).starts,
  });
}
