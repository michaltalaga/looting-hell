import type { Drafts } from "../drafts.ts";
import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { MakeResult } from "../madeFiles.ts";
import { startedJob } from "./httpJobs.ts";
import type { Fetch, HttpJobs } from "./httpJobs.ts";
import { POLL_MS } from "./httpMadeFiles.ts";

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, POLL_MS));
const JSON_HEADERS = { "Content-Type": "application/json" };

/** A record's drafts on the editor's local server, over its API: making them is a job on the server, followed until it ends. */
export class HttpDrafts implements Drafts {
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

  async list(collectionId: string, recordId: string): Promise<readonly string[]> {
    const response = await this.fetch(this.recordUrl(collectionId, recordId));
    const body = (await response.json()) as Json;
    const drafts = isJsonObject(body) ? body["drafts"] : null;
    if (!response.ok || !Array.isArray(drafts)) throw new Error(`The drafts couldn't be read (HTTP ${response.status})`);
    return drafts.filter((draft): draft is string => typeof draft === "string");
  }

  async make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    const response = await this.fetch(this.recordUrl(collectionId, recordId), { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ from }) });
    const job = response.ok ? startedJob((await response.json()) as Json) : null;
    if (!job) return { failed: `The server refused (HTTP ${response.status})` };
    onJob?.(job);
    const ended = await this.jobs.follow(job, onLine, this.wait);
    return "done" in ended ? { made: true } : ended;
  }

  url(collectionId: string, recordId: string, draft: string): string {
    return `${this.recordUrl(collectionId, recordId)}/${draft.split("/").map(encodeURIComponent).join("/")}`;
  }

  async keep(collectionId: string, recordId: string, draft: string): Promise<string> {
    const response = await this.fetch(`${this.recordUrl(collectionId, recordId)}/keep`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ draft }) });
    const body = (await response.json().catch(() => null)) as Json;
    const file = isJsonObject(body) ? body["file"] : null;
    if (response.ok && typeof file === "string") return file;
    throw new Error(isJsonObject(body) && typeof body["error"] === "string" ? body["error"] : `The draft wasn't kept (HTTP ${response.status})`);
  }

  private recordUrl(collectionId: string, recordId: string): string {
    return `${this.baseUrl}/${encodeURIComponent(collectionId)}/${encodeURIComponent(recordId)}`;
  }
}
