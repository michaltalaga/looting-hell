import type { Drafts } from "../drafts.ts";
import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { MakeResult } from "../madeFiles.ts";
import type { Fetch, HttpJobs } from "./httpJobs.ts";
import { reasonIn } from "./reasonIn.ts";

const JSON_HEADERS = { "Content-Type": "application/json" };

/** A record's drafts on the editor's local server, over its API: making them is a job on the server, followed until it ends. */
export class HttpDrafts implements Drafts {
  private readonly baseUrl: string;
  private readonly fetch: Fetch;
  private readonly jobs: HttpJobs;

  constructor(baseUrl: string, fetch: Fetch, jobs: HttpJobs) {
    this.baseUrl = baseUrl;
    this.fetch = fetch;
    this.jobs = jobs;
  }

  async list(collectionId: string, recordId: string): Promise<readonly string[]> {
    const response = await this.fetch(this.recordUrl(collectionId, recordId));
    const body = (await response.json()) as Json;
    const drafts = isJsonObject(body) ? body["drafts"] : null;
    if (!response.ok || !Array.isArray(drafts)) throw new Error(`The drafts couldn't be read (HTTP ${response.status})`);
    return drafts.filter((draft): draft is string => typeof draft === "string");
  }

  make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    return this.jobs.run(this.recordUrl(collectionId, recordId), { from }, { onLine, onJob });
  }

  url(collectionId: string, recordId: string, draft: string): string {
    return `${this.recordUrl(collectionId, recordId)}/${draft.split("/").map(encodeURIComponent).join("/")}`;
  }

  async keep(collectionId: string, recordId: string, draft: string): Promise<string> {
    const response = await this.fetch(`${this.recordUrl(collectionId, recordId)}/keep`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ draft }) });
    const body = (await response.json().catch(() => null)) as Json;
    const file = isJsonObject(body) ? body["file"] : null;
    if (response.ok && typeof file === "string") return file;
    throw new Error(reasonIn(body, response));
  }

  private recordUrl(collectionId: string, recordId: string): string {
    return `${this.baseUrl}/${encodeURIComponent(collectionId)}/${encodeURIComponent(recordId)}`;
  }
}
