import type { AfterSave } from "../afterSave.ts";
import type { HttpJobs } from "./httpJobs.ts";

/** What follows a save, done by the editor's local server as a job, followed until it ends. */
export class HttpAfterSave implements AfterSave {
  private readonly url: string;
  private readonly jobs: HttpJobs;

  constructor(url: string, jobs: HttpJobs) {
    this.url = url;
    this.jobs = jobs;
  }

  async run(say: (line: string) => void): Promise<string | null> {
    const ended = await this.jobs.run(this.url, null, { onLine: say });
    return "failed" in ended ? ended.failed : null;
  }
}
