import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GIT_DEPLOY } from "../../../infra/gitDeploy/settings.ts";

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
