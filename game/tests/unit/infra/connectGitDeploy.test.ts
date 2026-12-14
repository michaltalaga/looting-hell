import { describe, expect, it } from "vitest";
import type { CloudflareApi, HttpMethod } from "../../../infra/gitDeploy/cloudflareApi.ts";
import {
  connectGitDeploy,
  PLACEHOLDER_MODULE,
  PLACEHOLDER_MODULE_NAME,
  triggerBody,
} from "../../../infra/gitDeploy/connectGitDeploy.ts";
import type { GitDeploySettings } from "../../../infra/gitDeploy/settings.ts";

const SETTINGS: GitDeploySettings = {
  accountId: "acc",
  workerName: "game",
  compatibilityDate: "2026-01-01",
  repository: { ownerId: "1", ownerName: "owner", repoId: "2", repoName: "repo" },
  buildTokenUuid: "token",
  trigger: {
    name: "Deploy main",
    branch: "main",
    rootDirectory: "/game",
    buildCommand: "",
    deployCommand: "npm run deploy",
    buildCachingEnabled: true,
  },
};

interface Call {
  readonly method: HttpMethod;
  readonly path: string;
  readonly body?: unknown;
}

/** A CloudflareApi double: answers from a table of "METHOD path" keys and records every call. */
function fakeApi(answers: Record<string, unknown>): { api: CloudflareApi; calls: Call[] } {
  const calls: Call[] = [];
  const answer = <T>(method: HttpMethod, path: string, body?: unknown): Promise<T> => {
    calls.push({ method, path, body });
    const key = `${method} ${path}`;
    if (!(key in answers)) return Promise.reject(new Error(`unexpected ${key}`));
    return Promise.resolve(answers[key] as T);
  };
  return { api: { json: answer, form: answer }, calls };
}

const CONNECTION = { repo_connection_uuid: "conn" };
const EXISTING_TRIGGER = { trigger_uuid: "trig", repo_connection: CONNECTION };

describe("connect git deploy", () => {
  it("creates the Worker, the repository connection and the trigger when none exist", async () => {
    const { api, calls } = fakeApi({
      "GET /accounts/acc/workers/scripts": [{ id: "other", tag: "o" }],
      "PUT /accounts/acc/workers/scripts/game": { id: "game", tag: "tag" },
      "PUT /accounts/acc/builds/repos/connections": CONNECTION,
      "GET /accounts/acc/builds/workers/tag/triggers": [],
      "POST /accounts/acc/builds/triggers": { trigger_uuid: "new" },
    });
    const lines: string[] = [];

    const result = await connectGitDeploy(api, SETTINGS, (line) => lines.push(line));

    expect(result).toEqual({ workerTag: "tag", repoConnectionUuid: "conn", triggerUuid: "new" });
    expect(calls.find((call) => call.path === "/accounts/acc/builds/repos/connections")?.body).toEqual({
      provider_type: "github",
      provider_account_id: "1",
      provider_account_name: "owner",
      repo_id: "2",
      repo_name: "repo",
    });
    expect(calls.at(-1)?.body).toEqual(triggerBody(SETTINGS.trigger, "token", "tag", "conn"));
    expect(lines).toEqual([
      "Worker game created with a placeholder.",
      "Repository owner/repo connected.",
      'Trigger "Deploy main" created: pushes to main deploy.',
    ]);
  });

  it("uploads a placeholder module so a trigger can attach to the new Worker", async () => {
    const { api, calls } = fakeApi({
      "GET /accounts/acc/workers/scripts": [],
      "PUT /accounts/acc/workers/scripts/game": { id: "game", tag: "tag" },
      "PUT /accounts/acc/builds/repos/connections": CONNECTION,
      "GET /accounts/acc/builds/workers/tag/triggers": [],
      "POST /accounts/acc/builds/triggers": { trigger_uuid: "new" },
    });

    await connectGitDeploy(api, SETTINGS, () => undefined);

    const form = calls.find((call) => call.method === "PUT" && call.path.endsWith("/game"))?.body as FormData;
    const metadata = JSON.parse(await (form.get("metadata") as Blob).text());
    expect(metadata).toEqual({ main_module: PLACEHOLDER_MODULE_NAME, compatibility_date: "2026-01-01" });
    expect(await (form.get(PLACEHOLDER_MODULE_NAME) as Blob).text()).toBe(PLACEHOLDER_MODULE);
  });

  it("keeps an existing Worker and brings its trigger back to the settings", async () => {
    const { api, calls } = fakeApi({
      "GET /accounts/acc/workers/scripts": [{ id: "game", tag: "tag" }],
      "PUT /accounts/acc/builds/repos/connections": CONNECTION,
      "GET /accounts/acc/builds/workers/tag/triggers": [EXISTING_TRIGGER],
      "PATCH /accounts/acc/builds/triggers/trig": EXISTING_TRIGGER,
    });
    const lines: string[] = [];

    const result = await connectGitDeploy(api, SETTINGS, (line) => lines.push(line));

    expect(result.triggerUuid).toBe("trig");
    expect(calls.some((call) => call.method === "PUT" && call.path.endsWith("/scripts/game"))).toBe(false);
    expect(calls.at(-1)?.body).toEqual(triggerBody(SETTINGS.trigger, "token", "tag", "conn"));
    expect(lines).toEqual([
      "Worker game exists.",
      "Repository owner/repo connected.",
      'Trigger "Deploy main" updated: pushes to main deploy.',
    ]);
  });

  it("describes the trigger in the API's terms", () => {
    expect(triggerBody(SETTINGS.trigger, "token", "tag", "conn")).toEqual({
      external_script_id: "tag",
      repo_connection_uuid: "conn",
      build_token_uuid: "token",
      trigger_name: "Deploy main",
      build_command: "",
      deploy_command: "npm run deploy",
      root_directory: "/game",
      branch_includes: ["main"],
      branch_excludes: [],
      path_includes: ["*"],
      path_excludes: [],
      build_caching_enabled: true,
    });
  });
});
