// The Worker: sign-in and the account page, the players' saved games, the logs of their battles, then the game's files. The game's own routes go here too. This
// file is the project's: template updates leave it alone (worker/auth/ is the template's).
import { accountListPage, accountListRefused } from "./auth/accountListPage.ts";
import { accountPage } from "./auth/accountPage.ts";
import { ACCOUNT_LIST_PATH, ACCOUNT_PAGE_PATH, accountNoticeOf, type AccountsNamespace, forwardToAccounts, isAccountsPath, listAccounts, readSignedInUser } from "./auth/accounts.ts";
import { accountsObject } from "./auth/accountsObject.ts";
import { discord, facebook, github, google, microsoft, testProvider } from "./auth/providers.ts";
import { offeredProviders, readyAccounts, type WorkerSettings } from "./auth/signInProvider.ts";
import { answerBattlesRequest, type BattleBucket, isBattlesPath } from "./battles/battleLogs.ts";
import { answerSiteFile, type KeptFiles, type VersionFiles } from "./files/siteFiles.ts";
import { isGamesPath } from "./games/gamesApi.ts";
import { answerGamesRequest, forgetGamesOfAccount, type GamesNamespace } from "./games/players.ts";

export { GamesObject } from "./games/gamesObject.ts";

/** The ways to sign in, in the order of their buttons. Each is offered once the Worker has its settings. */
const SIGN_IN_PROVIDERS = [google, microsoft, github, discord, facebook, testProvider];

type Env = WorkerSettings & {
  readonly ACCOUNTS: AccountsNamespace;
  /** Keeps each player's saved games. wrangler.jsonc binds it as GAMES. */
  readonly GAMES: GamesNamespace;
  readonly ASSETS: VersionFiles;
  /** Every version's files whose names change with their content. wrangler.jsonc binds it as KEPT_FILES. */
  readonly KEPT_FILES: KeptFiles;
  /** The logs of all battles. wrangler.jsonc binds it as BATTLES. */
  readonly BATTLES: BattleBucket;
};

/** Keeps every account and session; an account's saved games go with it. wrangler.jsonc binds it as ACCOUNTS. */
export const AccountsObject = accountsObject(SIGN_IN_PROVIDERS, (userId, env: Env) => forgetGamesOfAccount(env.GAMES, userId));

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === ACCOUNT_PAGE_PATH) {
      const offered = offeredProviders(SIGN_IN_PROVIDERS, env, url.origin);
      return accountPage({
        user: await readSignedInUser(request, env.ACCOUNTS),
        providers: offered.map(({ provider }) => provider),
        readyAccounts: readyAccounts(offered),
        notice: accountNoticeOf(url.searchParams),
      });
    }
    if (url.pathname === ACCOUNT_LIST_PATH) {
      const list = await listAccounts(request, env.ACCOUNTS);
      return list === null ? accountListRefused() : accountListPage(list);
    }
    if (isAccountsPath(url.pathname)) return forwardToAccounts(request, env.ACCOUNTS);
    if (isGamesPath(url.pathname)) {
      return answerGamesRequest(request, {
        signedInId: async (asking) => (await readSignedInUser(asking, env.ACCOUNTS))?.id ?? null,
        games: env.GAMES,
        newGuestId: () => crypto.randomUUID(),
      });
    }
    if (isBattlesPath(url.pathname)) return answerBattlesRequest(request, env.BATTLES);
    return answerSiteFile(request, env.ASSETS, env.KEPT_FILES);
  },
};
