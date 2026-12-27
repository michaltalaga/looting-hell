import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { MadeFiles, MakeResult } from "../madeFiles.ts";
import type { Fetch } from "./httpApi.ts";
import { HttpApi } from "./httpApi.ts";
import type { HttpJobs } from "./httpJobs.ts";

/** Files made by the editor's local server, over its API: a make is a job on the server, followed until it ends. */
export class HttpMadeFiles implements MadeFiles {
  private readonly api: HttpApi;
  private readonly jobs: HttpJobs;

  constructor(baseUrl: string, fetch: Fetch, jobs: HttpJobs) {
    this.api = new HttpApi(baseUrl, fetch);
    this.jobs = jobs;
  }

  async madeFrom(collectionId: string): Promise<ReadonlyMap<string, Json>> {
    const body = await this.api.ask(this.api.url(collectionId));
    if (!isJsonObject(body)) throw new Error(`The server's answer doesn't say what ${collectionId} files were made from`);
    return new Map(Object.entries(body));
  }

  make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    return this.jobs.run(this.fileUrl(collectionId, recordId), { from }, { onLine, onJob });
  }

  fileUrl(collectionId: string, recordId: string): string {
    return this.api.url(collectionId, recordId);
  }
}
