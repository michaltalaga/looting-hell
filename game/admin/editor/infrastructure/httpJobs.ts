import type { JobSummary, Jobs } from "../jobs.ts";
import type { Json } from "../json.ts";
import type { MakeResult } from "../madeFiles.ts";
import type { Fetch } from "./httpApi.ts";
import { HttpApi, sending } from "./httpApi.ts";
import { messageOf } from "../messageOf.ts";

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
  private readonly api: HttpApi;
  private readonly wait: () => Promise<void>;

  constructor(baseUrl: string, fetch: Fetch, wait = pause) {
    this.api = new HttpApi(baseUrl, fetch);
    this.wait = wait;
  }

  async list(): Promise<readonly JobSummary[]> {
    return (await this.api.ask(this.api.url())) as unknown as JobSummary[];
  }

  /** One job as it is now, or null when the server has forgotten it. */
  async get(id: string): Promise<JobSummary | null> {
    return (await this.api.askIfThere(this.api.url(id))) as unknown as JobSummary | null;
  }

  /** Starts a job by posting to one of the server's APIs, and follows it until it ends. A server that can't be reached is a failure told like any other, so whoever waits is never left waiting. */
  async run(url: string, body: Json, { onLine, onJob }: JobListener): Promise<MakeResult> {
    try {
      const job = await this.api.askFor("job", url, sending("POST", body));
      onJob?.(job);
      return await this.follow(job, onLine);
    } catch (error) {
      return { failed: messageOf(error) };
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
