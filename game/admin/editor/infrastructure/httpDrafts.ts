import type { Drafts } from "../drafts.ts";
import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { MakeResult } from "../madeFiles.ts";
import type { Fetch } from "./httpApi.ts";
import { HttpApi, sending } from "./httpApi.ts";
import type { HttpJobs } from "./httpJobs.ts";

/** A record's drafts on the editor's local server, over its API: making them is a job on the server, followed until it ends. */
export class HttpDrafts implements Drafts {
  private readonly api: HttpApi;
  private readonly jobs: HttpJobs;

  constructor(baseUrl: string, fetch: Fetch, jobs: HttpJobs) {
    this.api = new HttpApi(baseUrl, fetch);
    this.jobs = jobs;
  }

  async list(collectionId: string, recordId: string): Promise<readonly string[]> {
    const body = await this.api.ask(this.api.url(collectionId, recordId));
    const drafts = isJsonObject(body) ? body["drafts"] : null;
    if (!Array.isArray(drafts)) throw new Error("The server's answer has no drafts");
    return drafts.filter((draft): draft is string => typeof draft === "string");
  }

  make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    return this.jobs.run(this.api.url(collectionId, recordId), { from }, { onLine, onJob });
  }

  url(collectionId: string, recordId: string, draft: string): string {
    return this.api.url(collectionId, recordId, ...draft.split("/"));
  }

  keep(collectionId: string, recordId: string, draft: string): Promise<string> {
    return this.api.askFor("file", this.api.url(collectionId, recordId, "keep"), sending("POST", { draft }));
  }
}
