import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { MadeFiles, MakeResult } from "../madeFiles.ts";
import { startedJob } from "./httpJobs.ts";
import type { Fetch, HttpJobs } from "./httpJobs.ts";

/** How often the page asks how a job goes, in milliseconds. */
export const POLL_MS = 400;

export const pause = () => new Promise<void>((resolve) => setTimeout(resolve, POLL_MS));

/** Files made by the editor's local server, over its API: a make is a job on the server, followed until it ends. */
export class HttpMadeFiles implements MadeFiles {
  private readonly baseUrl: string;
  private readonly fetch: Fetch;
  private readonly jobs: HttpJobs;
  private readonly wait: () => Promise<void>;

  constructor(baseUrl: string, fetch: Fetch, jobs: HttpJobs, wait = pause) {
    this.baseUrl = baseUrl;
    this.fetch = fetch;
    this.jobs = jobs;
    this.wait = wait;
  }

  async madeFrom(collectionId: string): Promise<ReadonlyMap<string, Json>> {
    const response = await this.fetch(`${this.baseUrl}/${encodeURIComponent(collectionId)}`);
    const body = (await response.json()) as Json;
    if (!response.ok || !isJsonObject(body)) throw new Error(`What ${collectionId} files were made from couldn't be read (HTTP ${response.status})`);
    return new Map(Object.entries(body));
  }

  async make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    const response = await this.fetch(this.fileUrl(collectionId, recordId), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from }) });
    const job = response.ok ? startedJob((await response.json()) as Json) : null;
    if (!job) return { failed: `The server refused (HTTP ${response.status})` };
    onJob?.(job);
    const ended = await this.jobs.follow(job, onLine, this.wait);
    return "done" in ended ? { made: true } : ended;
  }

  fileUrl(collectionId: string, recordId: string): string {
    return `${this.baseUrl}/${encodeURIComponent(collectionId)}/${encodeURIComponent(recordId)}`;
  }
}
