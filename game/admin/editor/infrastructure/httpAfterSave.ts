import type { AfterSave } from "../afterSave.ts";
import type { Json } from "../json.ts";
import { startedJob } from "./httpJobs.ts";
import type { Fetch, HttpJobs } from "./httpJobs.ts";
import { pause } from "./httpMadeFiles.ts";

/** What follows a save, done by the editor's local server as a job, followed until it ends. */
export class HttpAfterSave implements AfterSave {
  private readonly url: string;
  private readonly fetch: Fetch;
  private readonly jobs: HttpJobs;
  private readonly wait: () => Promise<void>;

  constructor(url: string, fetch: Fetch, jobs: HttpJobs, wait = pause) {
    this.url = url;
    this.fetch = fetch;
    this.jobs = jobs;
    this.wait = wait;
  }

  async run(say: (line: string) => void): Promise<string | null> {
    const response = await this.fetch(this.url, { method: "POST" });
    const job = response.ok ? startedJob((await response.json()) as Json) : null;
    if (!job) return `The server refused (HTTP ${response.status})`;
    const ended = await this.jobs.follow(job, say, this.wait);
    return "failed" in ended ? ended.failed : null;
  }
}
