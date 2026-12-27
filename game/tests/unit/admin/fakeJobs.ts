import type { JobSummary, Jobs } from "../../../admin/editor/jobs.ts";

/** The server's jobs, as a test sets them. */
export class FakeJobs implements Jobs {
  jobs: JobSummary[] = [];

  list(): Promise<readonly JobSummary[]> {
    return Promise.resolve(this.jobs);
  }
}
