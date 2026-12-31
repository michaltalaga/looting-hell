// Checks the game's own deploy: what comes before it, and what changes set it off, beyond what every Cloudflare app has.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, test } from "node:test";
import { BUILDS_CONFIG_FILE, loadGitDeploySettings, WRANGLER_CONFIG_FILE } from "../../infra/cloudflare/loadSettings.ts";
import { triggersDeploy } from "../../infra/cloudflare/watchPaths.ts";

const GAME_PATH = resolve(import.meta.dirname, "../..");
const readGameFile = (file: string): string => readFileSync(resolve(GAME_PATH, file), "utf8");
const { watchPaths } = loadGitDeploySettings(readGameFile(WRANGLER_CONFIG_FILE), readGameFile(BUILDS_CONFIG_FILE)).trigger;

test("a deploy builds the game, keeps its files and has a place for the battles' logs before the version goes live", () => {
  const { scripts } = JSON.parse(readGameFile("package.json"));

  assert.match(scripts.predeploy, /^npm run build && .*node infra\/keptFiles\/main\.ts && .*node infra\/battleLogs\/main\.ts$/);
});

describe("the game's build watch paths", () => {
  for (const path of ["game/index.html", "game/vite.config.ts", "game/tsconfig.json", "game/.nvmrc", "game/src/themes/lootingHell/content/warbands/mad-megs-mob.json"]) {
    test(`deploy when ${path} changes`, () => {
      assert.equal(triggersDeploy(path, watchPaths), true);
    });
  }

  for (const path of [
    "game/vitest.config.ts",
    "game/tests/unit/architecture.test.ts",
    "game/admin/main.ts",
    "game/admin/vite.config.ts",
    "game/balance/run.ts",
    "game/tools/battles/run.ts",
    ".claude/rules/game.md",
  ]) {
    test(`skip the deploy when only ${path} changes`, () => {
      assert.equal(triggersDeploy(path, watchPaths), false);
    });
  }
});
