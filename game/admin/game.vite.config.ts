import { cloudflare, type PluginConfig } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import { startLocalSignIn } from "../infra/signIn/localSignIn.ts";
import { gameRelease } from "../tools/site/gameRelease.ts";
import { keptFiles } from "../tools/site/keptFiles.ts";
import { listsAnew } from "../tools/site/listsAnew.ts";
import { threadBeside } from "../tools/site/threadBeside.ts";
import { restartsWithItsCode } from "./editor/server/restartsWithItsCode.ts";
import { CONTENT_ROOT, EDITOR_SERVER, GAME_FOLDER, board } from "./editorServer.ts";
import { ADMIN_ACCOUNT, PLAYER_ACCOUNTS, signedInFromTheStart } from "./localAccounts.ts";

/** How Cloudflare's plugin runs the Worker: as cloudflare.config.ts says, with these settings besides. */
const theWorker = (settings: Readonly<Record<string, string>>): PluginConfig => ({
  config: (loaded) => ({ ...loaded, worker: { ...loaded.worker, env: { ...loaded.worker.env, ...texts(settings) } } }),
  // Where the games and accounts of one's own computer have been since before the plugin's version 2, which has another place for them.
  persistState: { path: ".wrangler/state" },
  // The Worker's code has types of its own.
  types: { generate: false },
  // No debugger for the Worker: two such servers started at once, as the browser tests' are, would both take the same port for it.
  inspectorPort: false,
});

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
    plugins: [gameRelease(GAME_FOLDER), keptFiles("models"), threadBeside("src/recordingThread.ts"), listsAnew("src"), signedInFromTheStart(signIn), cloudflare(theWorker(signIn.settings)), restartsWithItsCode(board), ...EDITOR_SERVER],
  };
});
