import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { MadeFiles, MakeResult } from "../madeFiles.ts";
import type { Fetch, HttpJobs } from "./httpJobs.ts";
import { reasonIn } from "./reasonIn.ts";

/** Files made by the editor's local server, over its API: a make is a job on the server, followed until it ends. */
export class HttpMadeFiles implements MadeFiles {
  private readonly baseUrl: string;
  private readonly fetch: Fetch;
  private readonly jobs: HttpJobs;

  constructor(baseUrl: string, fetch: Fetch, jobs: HttpJobs) {
    this.baseUrl = baseUrl;
    this.fetch = fetch;
    this.jobs = jobs;
  }

  async madeFrom(collectionId: string): Promise<ReadonlyMap<string, Json>> {
    const response = await this.fetch(`${this.baseUrl}/${encodeURIComponent(collectionId)}`);
    const body = (await response.json()) as Json;
    if (!response.ok || !isJsonObject(body)) throw new Error(`What ${collectionId} files were made from couldn't be read: ${reasonIn(body, response)}`);
    return new Map(Object.entries(body));
  }

  make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    return this.jobs.run(this.fileUrl(collectionId, recordId), { from }, { onLine, onJob });
  }

  fileUrl(collectionId: string, recordId: string): string {
    return `${this.baseUrl}/${encodeURIComponent(collectionId)}/${encodeURIComponent(recordId)}`;
  }
}
