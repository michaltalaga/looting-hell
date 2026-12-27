import type { JobSummary, Jobs } from "../jobs.ts";
import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { MakeResult } from "../madeFiles.ts";

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** How often the page asks how a job goes, in milliseconds. */
export const POLL_MS = 400;
/** How many times in a row the page may get no answer before it gives a job up: some 20 seconds, longer than the server takes to start again. */
const UNANSWERED_ALLOWED = 50;

export const pause = () => new Promise<void>((resolve) => setTimeout(resolve, POLL_MS));

/** What is told of a job on its way: its id once it has started, and each line it says. */
export interface JobListener {
  readonly onLine: (line: string) => void;
  readonly onJob?: ((jobId: string) => void) | undefined;
}

/** The local server's jobs, over its API. */
export class HttpJobs implements Jobs {
  private readonly baseUrl: string;
  private readonly fetch: Fetch;
  private readonly wait: () => Promise<void>;

  constructor(baseUrl: string, fetch: Fetch, wait = pause) {
    this.baseUrl = baseUrl;
    this.fetch = fetch;
    this.wait = wait;
  }

  async list(): Promise<readonly JobSummary[]> {
    const response = await this.fetch(this.baseUrl);
    if (!response.ok) throw new Error(`The jobs couldn't be read (HTTP ${response.status})`);
    return (await response.json()) as JobSummary[];
  }

  /** One job as it is now, or null when the server has forgotten it. */
  async get(id: string): Promise<JobSummary | null> {
    const response = await this.fetch(`${this.baseUrl}/${encodeURIComponent(id)}`);
    return response.ok ? ((await response.json()) as JobSummary) : null;
  }

  /** Starts a job by posting to one of the server's APIs, and follows it until it ends. A server that can't be reached is a failure told like any other, so whoever waits is never left waiting. */
  async run(url: string, body: Json, { onLine, onJob }: JobListener): Promise<MakeResult> {
    try {
      const response = await this.fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const job = response.ok ? startedJob((await response.json()) as Json) : null;
      if (!job) return { failed: `The server refused (HTTP ${response.status})` };
      onJob?.(job);
      return await this.follow(job, onLine);
    } catch (error) {
      return { failed: error instanceof Error ? error.message : String(error) };
    }
  }

  /**
   * Asks every so often how a job goes until it ends, telling each new line it said, and says how it
   * ended: done, or why it failed. One question without an answer isn't the job's end.
   */
  async follow(id: string, onLine: (line: string) => void): Promise<MakeResult> {
    let heard = 0;
    let unanswered = 0;
    for (;;) {
      const job = await this.get(id).catch(() => "unanswered" as const);
      if (job === "unanswered") {
        unanswered += 1;
        if (unanswered > UNANSWERED_ALLOWED) return { failed: "The server doesn't answer any more" };
        await this.wait();
        continue;
      }
      unanswered = 0;
      if (!job) return { failed: "The server forgot the job: was it started again?" };
      const fresh = Math.min(job.said - heard, job.lines.length);
      for (const line of job.lines.slice(job.lines.length - fresh)) onLine(line);
      heard = job.said;
      if (job.state === "done") return { made: true };
      if (job.state === "failed") return { failed: job.error ?? "It failed" };
      await this.wait();
    }
  }
}

/** The id of the job a server started, from its answer. */
function startedJob(body: Json): string | null {
  return isJsonObject(body) && typeof body["job"] === "string" ? body["job"] : null;
}
