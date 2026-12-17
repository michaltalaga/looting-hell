import { GamesController } from "../application/games/gamesController";
import type { GamesView } from "../application/games/gamesView";
import type { Theme } from "../domain/model/theme";
import type { AccountStatus } from "../domain/ports/accountStatus";
import type { GameLibrary } from "../domain/ports/gameLibrary";
import type { PageNavigator } from "../domain/ports/pageNavigator";
import type { RandomSource } from "../domain/ports/randomSource";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";
import { campaignContext } from "./composeGame";

/** What only the host can give the games screen: where to draw, where the games are kept, how to open a page, who is signed in, and randomness for a new game. */
export interface GamesHost {
  readonly view: GamesView;
  readonly library: GameLibrary;
  readonly navigator: PageNavigator;
  readonly account: AccountStatus;
  readonly random: RandomSource;
  /** Defaults to the looting Hell theme. */
  readonly theme?: Theme;
}

/** The games screen's composition root. */
export function composeGames(host: GamesHost): GamesController {
  return new GamesController({
    view: host.view,
    library: host.library,
    navigator: host.navigator,
    account: host.account,
    context: campaignContext(host.theme ?? LOOTING_HELL, host.random),
  });
}
