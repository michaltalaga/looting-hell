import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "jsonc-parser";
import { describe, expect, it } from "vitest";
import {
  BUILDS_CONFIG_FILE,
  loadGitDeploySettings,
  WRANGLER_CONFIG_FILE,
} from "../../../infra/gitDeploy/loadSettings.ts";
import { matchesRule, triggersDeploy } from "../../../infra/gitDeploy/watchPaths.ts";

const GAME_DIRECTORY = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const readGameFile = (file: string): string => readFileSync(resolve(GAME_DIRECTORY, file), "utf8");
const SETTINGS = loadGitDeploySettings(readGameFile(WRANGLER_CONFIG_FILE), readGameFile(BUILDS_CONFIG_FILE));

describe("git deploy settings", () => {
  it("name the account, Worker and compatibility date of wrangler.jsonc", () => {
    expect(SETTINGS).toMatchObject({
      accountId: "8a69092c2dc815c05f705ceb02f2e2b5",
      workerName: "looting-hell",
      compatibilityDate: "2026-12-01",
    });
  });

  it("build the game folder of this repository from the branch live, which only tested commits reach", () => {
    expect(SETTINGS.repository).toEqual({
      ownerId: "10220151",
      ownerName: "michaltalaga",
      repoId: "1495587425",
      repoName: "looting-hell",
    });
    expect(SETTINGS.trigger).toMatchObject({ branch: "live", rootDirectory: "/game" });
  });

  it("serve the game on its own domain", () => {
    const wrangler = parse(readGameFile(WRANGLER_CONFIG_FILE));

    expect(wrangler.routes).toContainEqual({ pattern: "lootinghell.com", custom_domain: true });
  });

  it("deploy with the package's deploy script, which runs wrangler and then applies these settings", () => {
    const manifest = JSON.parse(readGameFile("package.json"));

    expect(SETTINGS.trigger.deployCommand).toBe("npm run deploy");
    expect(manifest.scripts.deploy).toBe("wrangler deploy && NODE_USE_ENV_PROXY=1 node infra/gitDeploy/main.ts");
  });
});

describe("build watch paths", () => {
  const watchPaths = SETTINGS.trigger.watchPaths;

  it.each([
    "game/src/main.ts",
    "game/index.html",
    "game/package.json",
    "game/package-lock.json",
    "game/vite.config.ts",
    "game/tsconfig.json",
    "game/wrangler.jsonc",
    "game/wrangler.builds.jsonc",
    "game/.nvmrc",
  ])("deploy when %s changes", (path) => {
    expect(triggersDeploy(path, watchPaths)).toBe(true);
  });

  it.each([
    "README.md",
    "CLAUDE.md",
    "docs/design.md",
    "prompts/fix-dependabot.md",
    ".github/workflows/dependabot-check.yml",
    ".github/dependabot.yml",
    "prototypes/scene-test/src/main.ts",
    "game/tests/unit/infra/settings.test.ts",
    "game/infra/gitDeploy/loadSettings.ts",
    "game/playwright.config.ts",
    "game/vitest.config.ts",
    "game/tsconfig.tests.json",
  ])("skip the deploy when only %s changes", (path) => {
    expect(triggersDeploy(path, watchPaths)).toBe(false);
  });
});

describe("watch path rules", () => {
  it.each([
    ["game/src/a.ts", "*", true],
    ["game/src/a.ts", "game/*", true],
    ["docs/a.md", "game/*", false],
    ["docs/a.md", "*.md", true],
    ["docs/a.ts", "*.md", false],
    ["game/index.html", "game/index.html", true],
    ["game/index.htm", "game/index.html", false],
  ])("%s against %s matches: %s", (path, rule, expected) => {
    expect(matchesRule(path, rule)).toBe(expected);
  });
});
