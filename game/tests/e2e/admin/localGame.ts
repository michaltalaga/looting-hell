import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, readdir, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FAKE_BLENDER } from "./adminContent.ts";

/** The game as `npm start` runs it, with its saved games and the content editor beside it, on a copy of its own: what a test saves changes only that. */
export interface LocalGame {
  readonly folder: string;
  stop(): Promise<void>;
}

const GAME = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
/** What of the game's folder the server reads: its pages, its code, its files, its Worker, the editor and the simulator beside it. */
const PARTS = ["index.html", "games.html", "camp.html", "trial.html", "package.json", "wrangler.jsonc", "cloudflare.config.ts", "src", "public", "worker", "admin", "balance"];
/** Where each spec's game runs: specs run side by side, so each needs an address of its own. */
export const LOCAL_GAME_URLS = { editor: "http://127.0.0.1:5177", accounts: "http://127.0.0.1:5178", styles: "http://127.0.0.1:5179" };
/** How often to look whether the server answers yet, and for how long. */
const LOOK_AGAIN_MS = 250;
const START_TIMEOUT_MS = 60_000;

export async function startLocalGame(url: string): Promise<LocalGame> {
  const folder = await mkdtemp(join(tmpdir(), "looting-hell-local-game-"));
  await Promise.all(PARTS.map((part) => cp(join(GAME, part), join(folder, part), { recursive: true })));
  await linkPackages(join(GAME, "node_modules"), join(folder, "node_modules"));
  const vite = join(GAME, "node_modules", "vite", "bin", "vite.js");
  const server = spawn(process.execPath, [vite, "--config", join(GAME, "admin", "game.vite.config.ts"), "--host", "127.0.0.1", "--port", new URL(url).port], {
    cwd: GAME,
    env: { ...process.env, ADMIN_CONTENT_ROOT: folder, ADMIN_PIXEL_DRAFTS_ROOT: join(folder, "pixel-drafts"), ADMIN_BLENDER_COMMAND: FAKE_BLENDER },
    stdio: ["ignore", "ignore", "inherit"],
  });
  const stop = async () => {
    if (server.exitCode === null) {
      const ended = once(server, "exit");
      server.kill();
      await ended;
    }
    await rm(folder, { recursive: true, force: true });
  };
  for (const until = Date.now() + START_TIMEOUT_MS; !(await answers(url)); await new Promise((next) => setTimeout(next, LOOK_AGAIN_MS))) {
    if (server.exitCode === null && Date.now() < until) continue;
    await stop();
    throw new Error("The game's local server didn't start");
  }
  return { folder, stop };
}

const answers = (url: string) => fetch(url).then((response) => response.ok, () => false);

/** The game's packages, each linked rather than the folder whole, so that what the server keeps beside them is the copy's own. */
async function linkPackages(from: string, to: string): Promise<void> {
  await mkdir(to);
  const names = (await readdir(from)).filter((name) => !name.startsWith(".vite"));
  await Promise.all(names.map((name) => symlink(join(from, name), join(to, name), "junction")));
}
