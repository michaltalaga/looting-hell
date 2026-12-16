import type { JobSummary, Jobs } from "../jobs.ts";
import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** The local server's jobs, over its API. */
export class HttpJobs implements Jobs {
  private readonly baseUrl: string;
  private readonly fetch: Fetch;

  constructor(baseUrl: string, fetch: Fetch) {
    this.baseUrl = baseUrl;
    this.fetch = fetch;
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

  /**
   * Asks every so often how a job goes until it ends, telling each new line it said, and says how it
   * ended: done, or why it failed.
   */
  async follow(id: string, onLine: (line: string) => void, wait: () => Promise<void>): Promise<{ readonly done: true } | { readonly failed: string }> {
    let heard = 0;
    for (;;) {
      const job = await this.get(id);
      if (!job) return { failed: "The server forgot the job: was it started again?" };
      const fresh = Math.min(job.said - heard, job.lines.length);
      for (const line of job.lines.slice(job.lines.length - fresh)) onLine(line);
      heard = job.said;
      if (job.state === "done") return { done: true };
      if (job.state === "failed") return { failed: job.error ?? "It failed" };
      await wait();
    }
  }
}

/** The id of the job a server started, from its answer. */
export function startedJob(body: Json): string | null {
  return isJsonObject(body) && typeof body["job"] === "string" ? body["job"] : null;
}
