import type { CellVersion, GridCells, GridMadeFrom } from "../grids.ts";
import { isJsonObject, textOf } from "../json.ts";
import type { Json } from "../json.ts";
import type { MakeResult } from "../madeFiles.ts";
import type { Fetch } from "./httpApi.ts";
import { HttpApi } from "./httpApi.ts";
import type { HttpJobs } from "./httpJobs.ts";

/** A grid's cells on the editor's local server, over its API: a make is a job on the server, followed until it ends. */
export class HttpGrids implements GridCells {
  private readonly api: HttpApi;
  private readonly jobs: HttpJobs;

  constructor(baseUrl: string, fetch: Fetch, jobs: HttpJobs) {
    this.api = new HttpApi(baseUrl, fetch);
    this.jobs = jobs;
  }

  async madeFrom(gridId: string): Promise<GridMadeFrom> {
    const body = await this.api.ask(this.api.url(gridId));
    if (!isJsonObject(body)) throw new Error(`The server's answer doesn't say what the ${gridId} cells were made from`);
    return Object.fromEntries(Object.entries(body).filter((entry): entry is [string, Record<string, Json>] => isJsonObject(entry[1])));
  }

  make(gridId: string, rowId: string, columnId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    return this.jobs.run(this.api.url(gridId, rowId, columnId), { from }, { onLine, onJob });
  }

  tryMore(gridId: string, rowId: string, columnId: string, from: Json, count: number, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    return this.jobs.run(this.api.url(gridId, rowId, columnId, "tries"), { from, count }, { onLine, onJob });
  }

  async versions(gridId: string, rowId: string, columnId: string): Promise<readonly CellVersion[]> {
    const versions = await this.listAt(this.api.url(gridId, rowId, columnId, "versions"));
    return versions.filter(isJsonObject).map((version) => ({ id: textOf(version["id"]), note: textOf(version["note"]), inUse: version["inUse"] === true }));
  }

  versionPreviewUrl(gridId: string, rowId: string, columnId: string, versionId: string): string {
    return this.api.url(gridId, rowId, columnId, "versions", versionId, "preview");
  }

  async use(gridId: string, rowId: string, columnId: string, versionId: string): Promise<void> {
    await this.api.ask(this.api.url(gridId, rowId, columnId, "versions", versionId, "use"), { method: "POST" });
  }

  previewUrl(gridId: string, rowId: string, columnId: string): string {
    return this.api.url(gridId, rowId, columnId, "preview");
  }

  modelUrl(gridId: string, rowId: string, columnId: string): string {
    return this.api.url(gridId, rowId, columnId, "model");
  }

  async stepUrls(gridId: string, rowId: string, columnId: string): Promise<readonly string[]> {
    const names = await this.listAt(this.api.url(gridId, rowId, columnId, "steps"));
    return names.filter((name): name is string => typeof name === "string").map((name) => this.api.url(gridId, rowId, columnId, "steps", name));
  }

  /** What a cell has there, which is nothing where the server has none to tell of. */
  private async listAt(url: string): Promise<readonly Json[]> {
    const body = await this.api.ask(url).catch(() => []);
    return Array.isArray(body) ? body : [];
  }
}
