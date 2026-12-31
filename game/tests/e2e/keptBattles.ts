import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Page } from "@playwright/test";
import { courseOf, outcomeOf, readBattle } from "../../tools/battles/playedBattle.ts";
import type { Outcome } from "../../tools/battles/playedBattle.ts";
import { SERVER_STATE } from "./serverState.ts";

/** The bucket of battles' logs, as wrangler.jsonc names it; `wrangler dev` has one of its own on this machine. */
const BUCKET = "looting-hell-battles";
const LOG_ADDRESS = /\/api\/battles\/([^/?]+)\?/;

/** Notes the battles that a page sends logs of from now on; ask it later how each ended by what the server has kept, in the order they were begun. */
export function noteBattles(page: Page): () => Promise<readonly (Outcome | null)[]> {
  const names = new Set<string>();
  page.on("request", (request) => {
    const name = LOG_ADDRESS.exec(request.url())?.[1];
    if (name !== undefined) names.add(name);
  });
  return () => Promise.all(Array.from(names, howItEnded));
}

async function howItEnded(name: string): Promise<Outcome | null> {
  const { stdout } = await promisify(execFile)("npx", ["wrangler", "r2", "object", "get", `${BUCKET}/${name}.jsonl`, "--local", "--persist-to", SERVER_STATE, "--pipe"], { maxBuffer: 16 * 1024 * 1024 }).catch(() => ({ stdout: "" }));
  const battle = readBattle(name, stdout);
  return battle && outcomeOf(courseOf(battle), battle.about.sideId);
}
