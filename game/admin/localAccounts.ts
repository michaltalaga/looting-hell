// Signed in from the start on your own computer: the game's local server (game.vite.config.ts) signs a browser in as the local
// admin when it first opens the game. The other accounts are a click away on the account page, each with games of its own.
import type { IncomingMessage } from "node:http";
import type { Plugin } from "vite";
import type { LocalSignIn } from "../infra/signIn/localSignIn.ts";
import { isAccountsPath, signInAddress } from "../worker/auth/accounts.ts";
import { testProvider } from "../worker/auth/providers.ts";

const ADMIN_ACCOUNT = "Admin";
/** The accounts on your own computer. The first one signed in to runs the app, and the server sees to it that it is the admin. */
export const LOCAL_ACCOUNTS = [ADMIN_ACCOUNT, "Player 1", "Player 2", "Player 3"];

/** Better Auth's session cookie, on an app served over plain HTTP. */
const SESSION_COOKIE = "better-auth.session_token";
/** Says that this browser was signed in once already, so whoever signs out plays on as a guest. Gone when the browser closes. */
const ARRIVED_COOKIE = "lh_arrived";

export function signedInFromTheStart(signIn: LocalSignIn): Plugin {
  return {
    name: "signed-in-from-the-start",
    configureServer(server) {
      server.httpServer?.once("close", signIn.stop);
      server.middlewares.use((request, response, next) => {
        const address = arrivalSignIn(request);
        if (address === null) return next();
        response.writeHead(302, { location: address, "set-cookie": `${ARRIVED_COOKIE}=1; Path=/; SameSite=Lax` }).end();
      });
    },
  };
}

/** Where a browser that opens a page of the game for the first time signs in and comes back from; null for any other request. */
export function arrivalSignIn({ url = "/", headers }: Pick<IncomingMessage, "url" | "headers">): string | null {
  const opensPage = headers["sec-fetch-dest"] === "document" && !isAccountsPath(url.split("?")[0] ?? "");
  const cookies = (headers.cookie ?? "").split(";").map((cookie) => cookie.split("=")[0]?.trim());
  if (!opensPage || cookies.includes(SESSION_COOKIE) || cookies.includes(ARRIVED_COOKIE)) return null;
  return signInAddress(testProvider.id, { as: ADMIN_ACCOUNT, to: url });
}
