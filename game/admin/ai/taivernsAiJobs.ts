import { open, rename } from "node:fs/promises";
import { join } from "node:path";
import type { AiJobs, AiJson, AiRequest, AiResult } from "./aiJobs.ts";
import { extensionOf } from "./fileKind.ts";

/** How many bytes of a file tell its kind. */
const SIGNATURE_BYTES = 12;

/** Why a job waits, as tAIverns says it: the reason, and its place in line. */
interface WaitingLike {
  readonly reason: string;
  readonly position: number;
}

/** A job as tAIverns tells it, as much of it as is told here. */
interface JobLike {
  readonly state: string;
  readonly waiting: WaitingLike | null;
}

/** How a worker says it is getting on. */
interface ProgressLike {
  readonly stage: string | null;
  readonly step: number | null;
  readonly steps: number | null;
  readonly message: string | null;
  readonly todo: number | null;
  readonly todos: number | null;
}

type EventLike = { readonly type: "state" | "end"; readonly job: JobLike } | { readonly type: "progress"; readonly progress: ProgressLike };

/** A todo's result as tAIverns gives it: its output and files by hash, or its error. */
interface TodoLike {
  readonly output: unknown;
  readonly seed: number | null;
  readonly files: readonly string[];
  readonly error: { readonly message: string } | null;
}

interface PostedLike {
  readonly id: string;
  /** The job as it stood when posted: one posted before under the same key may have ended already. */
  readonly job: { readonly state: string };
  results(): Promise<readonly TodoLike[]>;
}

/** What of the tAIverns client is used here (`@taiverns/client`'s `TaivernsClient`), so a test can stand in for it. */
export interface TaivernsLike {
  postTodos(kind: string, todos: { input?: unknown; files?: string[] }[], options: { model: string; tags: string[]; idempotencyKey: string }): Promise<PostedLike>;
  events(jobId: string): AsyncIterable<EventLike>;
  download(sha256: string, destination: string): Promise<void>;
}

/** States of a job that ended without its results: one posted before in such a state is never handed back. */
const ENDED_BADLY = new Set(["failed", "cancelled"]);
/** How many jobs that ended badly one key may be asked past, before the work is taken to fail for itself. */
const MOST_ASKED_AGAIN = 20;

/** What a waiting job's reason means to the person waiting. */
const WAITING: Readonly<Record<string, string>> = {
  noWorkers: "none of the tAIvern's machines is on",
  noPlugin: "no machine that is on can do this kind of job",
  requirements: "no machine that is on is strong enough for it",
  clientAway: "the editor hasn't handed over its files yet",
};

/**
 * AI jobs on tAIverns: a quest posted to a tAIvern, which one of its peons takes and runs. Its loot
 * is fetched into the folder given and named by its kind, as it comes named by its hash. The client
 * is connected on first use, and kept: it serves a job's files to the peon while the job runs, and
 * copies them to the tAIvern's store as it posts the job, so a job outlives an editor that stopped
 * (closed, or a cloud session gone to sleep): asking again under the same key collects its loot.
 */
export class TaivernsAiJobs implements AiJobs {
  private readonly connect: () => Promise<TaivernsLike>;
  private readonly projectTag: string;
  private client: Promise<TaivernsLike> | null = null;

  constructor(connect: () => Promise<TaivernsLike>, projectTag: string) {
    this.connect = connect;
    this.projectTag = projectTag;
  }

  async run(request: AiRequest, folder: string, say: (line: string) => void): Promise<readonly AiResult[]> {
    this.client ??= this.connect();
    const client = await this.client.catch((error: unknown) => {
      this.client = null;
      throw error;
    });
    const posted = await this.post(client, request, say);
    say(`Asked tAIverns: job ${posted.id}`);
    void follow(client, posted.id, say);
    const results = await posted.results();
    return Promise.all(results.map((result, index) => fetched(client, result, folder, index)));
  }

  /**
   * Posts the request under its key, which hands back the job posted before with it (as after the editor started
   * again); but where that job failed or was cancelled, as when a machine lost its connection, asks again under the
   * next key, so making a thing again is never stuck on an old failure.
   */
  private async post(client: TaivernsLike, request: AiRequest, say: (line: string) => void): Promise<PostedLike> {
    const todos = request.todos.map((todo) => ({ input: todo.input, ...(todo.files ? { files: [...todo.files] } : {}) }));
    for (let again = 0; again <= MOST_ASKED_AGAIN; again += 1) {
      const idempotencyKey = again === 0 ? request.key : `${request.key}#again-${again}`;
      const posted = await client.postTodos(request.kind, todos, { model: request.model, tags: [this.projectTag, ...request.tags], idempotencyKey });
      if (!ENDED_BADLY.has(posted.job.state)) return posted;
      say(`Job ${posted.id} ended without results (${posted.job.state}): asking again`);
    }
    throw new Error(`The same work failed ${MOST_ASKED_AGAIN + 1} times on tAIverns: look at why on the tAIvern before asking again`);
  }
}

/** Tells how a job goes, from its events, until it ends. Following is only for telling: if it stops, the job goes on. */
async function follow(client: TaivernsLike, jobId: string, say: (line: string) => void): Promise<void> {
  try {
    let last = "";
    for await (const event of client.events(jobId)) {
      const line = event.type === "progress" ? progressWords(event.progress) : stateWords(event.job);
      if (line && line !== last) say(line);
      last = line ?? last;
      if (event.type === "end") return;
    }
  } catch {
    // The result tells how the job ended; its progress is only news.
  }
}

/** A job's state in words, or null for one worth no line of its own. */
export function stateWords(job: JobLike): string | null {
  if (job.state === "queued" && job.waiting) {
    const why = WAITING[job.waiting.reason];
    return why ? `Waiting: ${why}` : `Waiting: number ${job.waiting.position} in line`;
  }
  if (job.state === "leased") return "A machine took it";
  if (job.state === "running") return "Running";
  return null;
}

/** A worker's progress in words, such as "sampling, step 3 of 20, item 2 of 4". */
export function progressWords(progress: ProgressLike): string {
  const parts = [progress.message ?? progress.stage ?? "Working"];
  if (progress.step !== null && progress.steps) parts.push(`step ${progress.step} of ${progress.steps}`);
  if (progress.todo !== null && progress.todos && progress.todos > 1) parts.push(`item ${progress.todo} of ${progress.todos}`);
  return parts.join(", ");
}

/** A todo's files, fetched into the folder and named by their order and kind; or why it failed. */
async function fetched(client: TaivernsLike, result: TodoLike, folder: string, todo: number): Promise<AiResult> {
  if (result.error) return { failed: result.error.message };
  const files: string[] = [];
  for (const [index, sha256] of result.files.entries()) {
    const fetching = join(folder, `${sha256}.part`);
    await client.download(sha256, fetching);
    const file = join(folder, `${todo + 1}-${index + 1}${extensionOf(await firstBytes(fetching))}`);
    await rename(fetching, file);
    files.push(file);
  }
  return { files, output: (result.output ?? null) as AiJson, seed: result.seed };
}

async function firstBytes(path: string): Promise<Uint8Array> {
  const file = await open(path);
  try {
    const bytes = new Uint8Array(SIGNATURE_BYTES);
    const { bytesRead } = await file.read(bytes, 0, SIGNATURE_BYTES, 0);
    return bytes.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}
