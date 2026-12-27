import type { Plugin } from "vite";
import { JOBS_API } from "../api.ts";
import type { JobState, JobSummary } from "../jobs.ts";
import type { Json } from "../json.ts";
import { localApi, namesOf } from "./localApi.ts";
import { notAllowed } from "./reply.ts";
import type { Reply } from "./reply.ts";
import { messageOf } from "../messageOf.ts";

/** Lines kept of what a job said: the page shows the last. */
const LINES_KEPT = 20;
/** Ended jobs kept on the board, so the page can tell how they ended. */
const ENDED_KEPT = 30;

/** What a job is for: a record, and which of its work. */
export interface JobAbout {
  readonly collection: string;
  readonly recordId: string;
  readonly task: string;
}

interface BoardJob extends JobAbout {
  readonly id: string;
  state: JobState;
  said: number;
  lines: string[];
  error: string | null;
  readonly ended: Promise<void>;
}

/** The local server's background jobs: each runs on its own while the page asks how it goes. */
export class JobBoard {
  private readonly jobs: BoardJob[] = [];
  private count = 0;

  /** Starts the work, unless the same work for the same record is already running: then that job is the answer. */
  start(about: JobAbout, work: (say: (line: string) => void) => Promise<void>): JobSummary {
    const running = this.jobs.find((job) => job.state === "running" && job.collection === about.collection && job.recordId === about.recordId && job.task === about.task);
    if (running) return summary(running);
    this.count += 1;
    const lines: string[] = [];
    const job: BoardJob = { ...about, id: String(this.count), state: "running", said: 0, lines, error: null, ended: Promise.resolve() };
    const say = (line: string) => {
      job.said += 1;
      lines.push(line);
      if (lines.length > LINES_KEPT) lines.shift();
    };
    // The work starts at once; one that throws before its first await fails like one that rejects.
    const ended = new Promise<void>((resolve) => resolve(work(say)))
      .then(
        () => void (job.state = "done"),
        (error: unknown) => {
          job.state = "failed";
          job.error = messageOf(error);
        },
      )
      .finally(() => this.forgetOld());
    this.jobs.push(Object.assign(job, { ended }));
    return summary(job);
  }

  /** Newest first. */
  list(): readonly JobSummary[] {
    return [...this.jobs].reverse().map(summary);
  }

  get(id: string): JobSummary | undefined {
    const job = this.jobs.find((candidate) => candidate.id === id);
    return job && summary(job);
  }

  /** Whether any job is still running. */
  isBusy(): boolean {
    return this.jobs.some((job) => job.state === "running");
  }

  /** Starts a job for a page that asked for it, which is told its id to follow it by. */
  startFor(reply: Reply, about: JobAbout, work: (say: (line: string) => void) => Promise<void>): JobSummary {
    const job = this.start(about, work);
    reply.json(202, { job: job.id });
    return job;
  }

  /** Waits for a job to end, however it ends. */
  async ended(id: string): Promise<void> {
    await this.jobs.find((job) => job.id === id)?.ended;
  }

  private forgetOld(): void {
    const ended = this.jobs.filter((job) => job.state !== "running");
    for (const old of ended.slice(0, Math.max(0, ended.length - ENDED_KEPT))) this.jobs.splice(this.jobs.indexOf(old), 1);
  }
}

function summary(job: BoardJob): JobSummary {
  return { id: job.id, collection: job.collection, recordId: job.recordId, task: job.task, state: job.state, said: job.said, lines: [...job.lines], error: job.error };
}

/** Answers `GET /` with every job and `GET /<id>` with one. */
export function answerJobs(board: JobBoard, method: string, path: string, reply: Reply): void {
  const [id, ...rest] = namesOf(path);
  if (method !== "GET") return notAllowed(method, path, reply);
  if (id === undefined) return reply.json(200, board.list() as unknown as Json);
  const job = rest.length === 0 ? board.get(id) : undefined;
  if (!job) return reply.json(404, { error: `No job ${path}` });
  reply.json(200, job as unknown as Json);
}

/** A Vite plugin that serves the board on the local dev server. */
export function jobsApi(board: JobBoard): Plugin {
  return localApi("jobs-api", JOBS_API, (request, reply) => answerJobs(board, request.method ?? "GET", request.url ?? "/", reply));
}
