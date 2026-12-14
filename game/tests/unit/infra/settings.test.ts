import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GIT_DEPLOY } from "../../../infra/gitDeploy/settings.ts";
import { matchesRule, triggersDeploy } from "../../../infra/gitDeploy/watchPaths.ts";

const WRANGLER_CONFIG = resolve(dirname(fileURLToPath(import.meta.url)), "../../../wrangler.jsonc");

/** wrangler.jsonc as data. Its comments are whole lines, so dropping those lines leaves JSON. */
function readWranglerConfig(): Record<string, unknown> {
  const lines = readFileSync(WRANGLER_CONFIG, "utf8").split("\n");
  return JSON.parse(lines.filter((line) => !line.trim().startsWith("//")).join("\n"));
}

describe("git deploy settings", () => {
  it("name the same account, Worker and compatibility date as wrangler.jsonc", () => {
    const config = readWranglerConfig();

    expect(GIT_DEPLOY.accountId).toBe(config.account_id);
    expect(GIT_DEPLOY.workerName).toBe(config.name);
    expect(GIT_DEPLOY.compatibilityDate).toBe(config.compatibility_date);
  });

  it("serve the game on its own domain", () => {
    expect(readWranglerConfig().routes).toContainEqual({ pattern: "lootinghell.com", custom_domain: true });
  });

  it("deploy with the package's deploy script", () => {
    const manifest = JSON.parse(readFileSync(resolve(dirname(WRANGLER_CONFIG), "package.json"), "utf8"));

    expect(GIT_DEPLOY.trigger.deployCommand).toBe("npm run deploy");
    expect(manifest.scripts.deploy).toBe("wrangler deploy");
  });
});

describe("build watch paths", () => {
  const watchPaths = GIT_DEPLOY.trigger.watchPaths;

  it.each([
    "game/src/main.ts",
    "game/index.html",
    "game/package.json",
    "game/package-lock.json",
    "game/vite.config.ts",
    "game/tsconfig.json",
    "game/wrangler.jsonc",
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
    "game/infra/gitDeploy/settings.ts",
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
