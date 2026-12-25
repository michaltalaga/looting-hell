// Runs the game on your own computer (npm start), with a few local accounts to sign in to on the account page.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ADMIN_ACCOUNT, PLAYER_ACCOUNTS } from "../../admin/localAccounts.ts";
import { startLocalSignIn } from "../signIn/localSignIn.ts";

const GAME = fileURLToPath(new URL("../..", import.meta.url));
/** Wrangler's own script, run by this Node: Windows starts npx only through a shell, which would split the accounts' names. */
const WRANGLER = fileURLToPath(new URL("../../node_modules/wrangler/bin/wrangler.js", import.meta.url));
const PORT = "5174";

const { settings, stop } = await startLocalSignIn(ADMIN_ACCOUNT, PLAYER_ACCOUNTS);
const vars = Object.entries(settings).flatMap(([name, value]) => ["--var", `${name}:${value}`]);
const server = spawn(process.execPath, [WRANGLER, "dev", "--port", PORT, "--infer-origin-from-routes=false", ...vars], { cwd: GAME, stdio: "inherit" });
server.once("exit", (code) => {
  stop();
  process.exitCode = code ?? 0;
});
