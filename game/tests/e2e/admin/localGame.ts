import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises";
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
/** What of the game's folder the server reads: its pages, its code, its files, its Worker and the editor. */
const PARTS = ["index.html", "games.html", "camp.html", "trial.html", "package.json", "wrangler.jsonc", "src", "public", "worker", "admin"];
const PORT = 5177;
export const LOCAL_GAME_URL = `http://127.0.0.1:${PORT}`;
/** How often to look whether the server answers yet, and for how long. */
const LOOK_AGAIN_MS = 250;
const START_TIMEOUT_MS = 60_000;

export async function startLocalGame(): Promise<LocalGame> {
  const folder = await mkdtemp(join(tmpdir(), "looting-hell-local-game-"));
  await Promise.all(PARTS.map((part) => cp(join(GAME, part), join(folder, part), { recursive: true })));
  await linkPackages(join(GAME, "node_modules"), join(folder, "node_modules"));
  await writeFile(join(folder, ".dev.vars"), "BETTER_AUTH_SECRET=browser-tests-only-not-the-deployed-secret\n");
  const vite = join(GAME, "node_modules", "vite", "bin", "vite.js");
  const server = spawn(process.execPath, [vite, "--config", join(GAME, "admin", "game.vite.config.ts"), "--host", "127.0.0.1", "--port", String(PORT)], {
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
  for (const until = Date.now() + START_TIMEOUT_MS; !(await answers()); await new Promise((next) => setTimeout(next, LOOK_AGAIN_MS))) {
    if (server.exitCode === null && Date.now() < until) continue;
    await stop();
    throw new Error("The game's local server didn't start");
  }
  return { folder, stop };
}

const answers = () => fetch(LOCAL_GAME_URL).then((response) => response.ok, () => false);

/** The game's packages, each linked rather than the folder whole, so that what the server keeps beside them is the copy's own. */
async function linkPackages(from: string, to: string): Promise<void> {
  await mkdir(to);
  const names = (await readdir(from)).filter((name) => !name.startsWith(".vite"));
  await Promise.all(names.map((name) => symlink(join(from, name), join(to, name), "junction")));
}
