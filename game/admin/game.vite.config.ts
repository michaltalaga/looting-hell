import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import { startLocalSignIn } from "../infra/signIn/localSignIn.ts";
import { gameRelease } from "../tools/site/gameRelease.ts";
import { keptFiles } from "../tools/site/keptFiles.ts";
import { listsAnew } from "../tools/site/listsAnew.ts";
import { restartsWithItsCode } from "./editor/server/restartsWithItsCode.ts";
import { CONTENT_ROOT, EDITOR_SERVER, GAME_FOLDER, board } from "./editorServer.ts";
import { ADMIN_ACCOUNT, PLAYER_ACCOUNTS, signedInFromTheStart } from "./localAccounts.ts";

/** Plain text settings as the plugin's bindings. */
const texts = (settings: Readonly<Record<string, string>>) => Object.fromEntries(Object.entries(settings).map(([name, value]) => [name, { type: "text" as const, value }]));

/**
 * The game on the developer's own machine (`npm start`): its pages, its Worker with the saved games, and the content
 * editor beside them at /admin/, so that a fighter is edited from the game itself. It signs the player in to a local
 * account. What is deployed is built by the game's own `vite.config.ts`, with neither editor nor local accounts in it.
 */
export default defineConfig(async () => {
  const signIn = await startLocalSignIn(ADMIN_ACCOUNT, PLAYER_ACCOUNTS);
  return {
    root: CONTENT_ROOT,
    // Apart from the editor's own server, which may run at the same time.
    cacheDir: "node_modules/.vite-game",
    // A page changes only when it is opened again: a file saved meanwhile would throw the player out of a battle.
    server: { port: 5174, strictPort: true, hmr: false },
    // No debugger for the Worker: two such servers started at once, as the browser tests' are, would both take the same port for it.
    plugins: [gameRelease(GAME_FOLDER), keptFiles("models"), listsAnew("src"), signedInFromTheStart(signIn), cloudflare({ config: (loaded) => ({ ...loaded, worker: { ...loaded.worker, env: { ...loaded.worker.env, ...texts(signIn.settings) } } }), inspectorPort: false }), restartsWithItsCode(board), ...EDITOR_SERVER],
  };
});
