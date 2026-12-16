import type { JobSummary } from "../jobs.ts";
import { button, h } from "./dom.ts";

/** Ended jobs shown under those still at work, newest first. */
const ENDED_SHOWN = 5;

/** What the list says of a job: what it is for, in the page's words, and a way to go to its record. */
export interface JobWords {
  readonly title: string;
  readonly open: (() => void) | null;
}

/** The server's jobs still at work, and the last few that ended, each with what it last said. */
export function jobsList(jobs: readonly JobSummary[], words: (job: JobSummary) => JobWords): HTMLElement[] {
  const shown = [...jobs.filter((job) => job.state === "running"), ...jobs.filter((job) => job.state !== "running").slice(0, ENDED_SHOWN)];
  if (shown.length === 0) return [];
  return [
    h("h2", {}, "Jobs"),
    ...shown.map((job) => {
      const { title, open } = words(job);
      const link = open ? button(title, open, { className: "link" }) : h("span", { className: "job-title" }, title);
      return h("div", { className: `job ${job.state}`, attrs: { "data-state": job.state, "data-job": `${job.collection}/${job.recordId}/${job.task}` } }, link, h("span", { className: "job-line" }, lastWords(job)));
    }),
  ];
}

function lastWords(job: JobSummary): string {
  if (job.state === "failed") return `Failed: ${job.error ?? ""}`;
  if (job.state === "done") return "Done.";
  return job.lines.at(-1) ?? "Starting…";
}
