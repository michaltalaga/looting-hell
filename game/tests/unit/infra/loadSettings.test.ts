import { describe, expect, it } from "vitest";
import { loadGitDeploySettings } from "../../../infra/gitDeploy/loadSettings.ts";

const WRANGLER = `// The Worker.
{
  "name": "game",
  "account_id": "acc",
  "compatibility_date": "2026-01-01",
}`;

const TRIGGER = {
  name: "Deploy main",
  branch: "main",
  root_directory: "/game",
  build_command: "",
  deploy_command: "npm run deploy",
  build_caching: true,
  watch_paths: { include: ["game/*"], exclude: ["game/tests/*"] },
};

const BUILDS = {
  repository: { owner_id: "1", owner_name: "owner", repo_id: "2", repo_name: "repo" },
  build_token_name: "game-deploy",
  trigger: TRIGGER,
};

const buildsWith = (changes: Record<string, unknown>): string => JSON.stringify({ ...BUILDS, ...changes });
const triggerWith = (changes: Record<string, unknown>): string => buildsWith({ trigger: { ...TRIGGER, ...changes } });

describe("load git deploy settings", () => {
  it("takes the account and Worker from wrangler.jsonc and the rest from wrangler.builds.jsonc", () => {
    const builds = `/* Builds. */ ${JSON.stringify(BUILDS)}`;

    expect(loadGitDeploySettings(WRANGLER, builds)).toEqual({
      accountId: "acc",
      workerName: "game",
      compatibilityDate: "2026-01-01",
      repository: { ownerId: "1", ownerName: "owner", repoId: "2", repoName: "repo" },
      buildTokenName: "game-deploy",
      trigger: {
        name: "Deploy main",
        branch: "main",
        rootDirectory: "/game",
        buildCommand: "",
        deployCommand: "npm run deploy",
        buildCachingEnabled: true,
        watchPaths: { include: ["game/*"], exclude: ["game/tests/*"] },
      },
    });
  });

  it("names the file and place of a syntax error", () => {
    expect(() => loadGitDeploySettings(WRANGLER, '{ "build_token_name" "x" }')).toThrow(
      "wrangler.builds.jsonc: ColonExpected at character 21.",
    );
  });

  it.each([
    ["[]", "wrangler.jsonc must be an object."],
    ['{ "name": 1 }', "wrangler.jsonc › account_id must be text."],
  ])("refuses wrangler.jsonc %s", (wrangler, message) => {
    expect(() => loadGitDeploySettings(wrangler, JSON.stringify(BUILDS))).toThrow(message);
  });

  it.each([
    [buildsWith({ repository: null }), "wrangler.builds.jsonc › repository must be an object."],
    [buildsWith({ build_token_name: undefined }), "wrangler.builds.jsonc › build_token_name must be text."],
    [triggerWith({ build_caching: "yes" }), "wrangler.builds.jsonc › trigger › build_caching must be true or false."],
    [
      triggerWith({ watch_paths: { include: "game/*", exclude: [] } }),
      "trigger › watch_paths › include must be a list of text.",
    ],
    [
      triggerWith({ watch_paths: { include: [], exclude: [1] } }),
      "trigger › watch_paths › exclude must be a list of text.",
    ],
  ])("refuses wrangler.builds.jsonc with a wrong field: %s", (builds, message) => {
    expect(() => loadGitDeploySettings(WRANGLER, builds)).toThrow(message);
  });
});
