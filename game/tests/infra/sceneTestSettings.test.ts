// Checks the 3D prototype's deploy settings: a Worker of its own, deployed from live only when its folder changes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, test } from "node:test";
import { BUILDS_CONFIG_FILE, loadGitDeploySettings, WRANGLER_CONFIG_FILE } from "../../infra/cloudflare/loadSettings.ts";
import { triggersDeploy } from "../../infra/cloudflare/watchPaths.ts";

const REPOSITORY_PATH = resolve(import.meta.dirname, "../../..");
const PROTOTYPE_FOLDER = "prototypes/scene-test";
const GAME_FOLDER = "game";

const readFile = (folder: string, file: string): string => readFileSync(resolve(REPOSITORY_PATH, folder, file), "utf8");
const loadSettings = (folder: string) => loadGitDeploySettings(readFile(folder, WRANGLER_CONFIG_FILE), readFile(folder, BUILDS_CONFIG_FILE));

const PROTOTYPE = loadSettings(PROTOTYPE_FOLDER);
const GAME = loadSettings(GAME_FOLDER);

describe("the 3D prototype's deploy settings", () => {
  test("deploy a Worker of its own, from its folder, on the branch the game deploys from", () => {
    assert.notEqual(PROTOTYPE.workerName, GAME.workerName);
    assert.equal(PROTOTYPE.accountId, GAME.accountId);
    assert.equal(PROTOTYPE.trigger.branch, GAME.trigger.branch);
    assert.equal(PROTOTYPE.trigger.rootDirectory, `/${PROTOTYPE_FOLDER}`);
  });

  test("deploy with the prototype's deploy script, which runs wrangler", () => {
    const manifest = JSON.parse(readFile(PROTOTYPE_FOLDER, "package.json"));

    assert.equal(PROTOTYPE.trigger.deployCommand, "npm run deploy");
    assert.match(manifest.scripts.deploy, /^wrangler deploy\b/);
  });

  for (const path of [`${PROTOTYPE_FOLDER}/src/main.ts`, `${PROTOTYPE_FOLDER}/wrangler.jsonc`, `${PROTOTYPE_FOLDER}/package-lock.json`]) {
    test(`deploy when ${path} changes`, () => {
      assert.equal(triggersDeploy(path, PROTOTYPE.trigger.watchPaths), true);
    });
  }

  for (const path of [`${GAME_FOLDER}/index.html`, `${GAME_FOLDER}/wrangler.jsonc`, "docs/memory.md"]) {
    test(`skip the deploy when only ${path} changes`, () => {
      assert.equal(triggersDeploy(path, PROTOTYPE.trigger.watchPaths), false);
    });
  }
});
