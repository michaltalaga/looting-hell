import type { AiJobs, RunCommand } from "./aiJobs.ts";
import { CommandAiJobs } from "./commandAiJobs.ts";
import { TaivernsAiJobs } from "./taivernsAiJobs.ts";
import type { TaivernsLike } from "./taivernsAiJobs.ts";

/** The environment variable that names the tAIvern to post to, with the key: `https://<key>@<server>/pools/<tAIvern>`. */
export const TAIVERNS_URL = "TAIVERNS_URL";

/** AI jobs that can't run, saying what to set up. */
class NoAiJobs implements AiJobs {
  run(): Promise<never> {
    return Promise.reject(new Error(`No tAIvern to ask: set ${TAIVERNS_URL} (in game/.env.local) to the tAIvern's connection string`));
  }
}

/**
 * Where the editor's AI jobs run: by `ADMIN_AI_COMMAND`, a command on this machine (the browser
 * tests' stand-in); else on the tAIvern `TAIVERNS_URL` names, tagged with the project's name; else
 * nowhere, and a job says what to set.
 */
export function chosenAiJobs(env: Readonly<Record<string, string | undefined>>, projectTag: string, runCommand: RunCommand, connect: (url: string) => Promise<TaivernsLike>): AiJobs {
  const command = env["ADMIN_AI_COMMAND"]?.trim();
  if (command) return new CommandAiJobs(command.split(/\s+/), runCommand);
  const url = env[TAIVERNS_URL]?.trim();
  return url ? new TaivernsAiJobs(() => connect(url), projectTag) : new NoAiJobs();
}

/** The tAIverns client, loaded only when a job is first asked for. */
export async function taivernsClient(url: string): Promise<TaivernsLike> {
  const { TaivernsClient } = await import("@taiverns/client");
  return new TaivernsClient(url);
}
