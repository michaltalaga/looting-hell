import type { CloudflareApi } from "./cloudflareApi.ts";
import type { GitDeploySettings, TriggerSettings } from "./settings.ts";

/** Served until Cloudflare's first build replaces it. A build trigger needs an existing Worker. */
export const PLACEHOLDER_MODULE_NAME = "placeholder.js";
export const PLACEHOLDER_MODULE =
  'export default { fetch() { return new Response("Looting Hell is being deployed.", { status: 503 }); } };\n';

export interface GitDeployResult {
  readonly workerTag: string;
  readonly repoConnectionUuid: string;
  readonly triggerUuid: string;
}

export type Log = (line: string) => void;

interface WorkerScript {
  readonly id: string;
  readonly tag: string;
}

interface Trigger {
  readonly trigger_uuid: string;
  readonly repo_connection: { readonly repo_connection_uuid: string };
}

/**
 * Makes Cloudflare deploy the Worker on every push to the configured branch. Safe to run again: it creates
 * what is missing and brings the trigger back to the settings.
 */
export async function connectGitDeploy(api: CloudflareApi, settings: GitDeploySettings, log: Log): Promise<GitDeployResult> {
  const workerTag = await ensureWorker(api, settings, log);
  const repoConnectionUuid = await connectRepository(api, settings, log);
  const triggerUuid = await ensureTrigger(api, settings, workerTag, repoConnectionUuid, log);
  return { workerTag, repoConnectionUuid, triggerUuid };
}

async function ensureWorker(api: CloudflareApi, settings: GitDeploySettings, log: Log): Promise<string> {
  const scriptsPath = `/accounts/${settings.accountId}/workers/scripts`;
  const scripts = await api.json<WorkerScript[]>("GET", scriptsPath);
  const existing = scripts.find((script) => script.id === settings.workerName);
  if (existing) {
    log(`Worker ${settings.workerName} exists.`);
    return existing.tag;
  }
  const created = await api.form<WorkerScript>("PUT", `${scriptsPath}/${settings.workerName}`, placeholderForm(settings));
  log(`Worker ${settings.workerName} created with a placeholder.`);
  return created.tag;
}

function placeholderForm(settings: GitDeploySettings): FormData {
  const form = new FormData();
  const metadata = { main_module: PLACEHOLDER_MODULE_NAME, compatibility_date: settings.compatibilityDate };
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  const module = new Blob([PLACEHOLDER_MODULE], { type: "application/javascript+module" });
  form.append(PLACEHOLDER_MODULE_NAME, module, PLACEHOLDER_MODULE_NAME);
  return form;
}

async function connectRepository(api: CloudflareApi, settings: GitDeploySettings, log: Log): Promise<string> {
  const { repository } = settings;
  const connection = await api.json<{ repo_connection_uuid: string }>(
    "PUT",
    `/accounts/${settings.accountId}/builds/repos/connections`,
    {
      provider_type: "github",
      provider_account_id: repository.ownerId,
      provider_account_name: repository.ownerName,
      repo_id: repository.repoId,
      repo_name: repository.repoName,
    },
  );
  log(`Repository ${repository.ownerName}/${repository.repoName} connected.`);
  return connection.repo_connection_uuid;
}

async function ensureTrigger(
  api: CloudflareApi,
  settings: GitDeploySettings,
  workerTag: string,
  repoConnectionUuid: string,
  log: Log,
): Promise<string> {
  const buildsPath = `/accounts/${settings.accountId}/builds`;
  const triggers = await api.json<Trigger[]>("GET", `${buildsPath}/workers/${workerTag}/triggers`);
  const existing = triggers.find((trigger) => trigger.repo_connection.repo_connection_uuid === repoConnectionUuid);
  const body = triggerBody(settings.trigger, settings.buildTokenUuid, workerTag, repoConnectionUuid);
  const saved = existing
    ? await api.json<Trigger>("PATCH", `${buildsPath}/triggers/${existing.trigger_uuid}`, body)
    : await api.json<Trigger>("POST", `${buildsPath}/triggers`, body);
  log(`Trigger "${settings.trigger.name}" ${existing ? "updated" : "created"}: pushes to ${settings.trigger.branch} deploy.`);
  return saved.trigger_uuid;
}

/** The Workers Builds trigger as the API takes it. */
export function triggerBody(
  trigger: TriggerSettings,
  buildTokenUuid: string,
  workerTag: string,
  repoConnectionUuid: string,
): Record<string, unknown> {
  return {
    external_script_id: workerTag,
    repo_connection_uuid: repoConnectionUuid,
    build_token_uuid: buildTokenUuid,
    trigger_name: trigger.name,
    build_command: trigger.buildCommand,
    deploy_command: trigger.deployCommand,
    root_directory: trigger.rootDirectory,
    branch_includes: [trigger.branch],
    branch_excludes: [],
    path_includes: ["*"],
    path_excludes: [],
    build_caching_enabled: trigger.buildCachingEnabled,
  };
}
