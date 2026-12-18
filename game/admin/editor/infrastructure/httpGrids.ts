import type { GridCells, GridMadeFrom } from "../grids.ts";
import { isJsonObject } from "../json.ts";
import type { Json } from "../json.ts";
import type { MakeResult } from "../madeFiles.ts";
import { startedJob } from "./httpJobs.ts";
import type { Fetch, HttpJobs } from "./httpJobs.ts";
import { POLL_MS } from "./httpMadeFiles.ts";

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, POLL_MS));

/** A grid's cells on the editor's local server, over its API: a make is a job on the server, followed until it ends. */
export class HttpGrids implements GridCells {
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

  async madeFrom(gridId: string): Promise<GridMadeFrom> {
    const response = await this.fetch(`${this.baseUrl}/${encodeURIComponent(gridId)}`);
    const body = (await response.json()) as Json;
    if (!response.ok || !isJsonObject(body)) throw new Error(`What the ${gridId} cells were made from couldn't be read (HTTP ${response.status})`);
    return Object.fromEntries(Object.entries(body).filter((entry): entry is [string, Record<string, Json>] => isJsonObject(entry[1])));
  }

  async make(gridId: string, rowId: string, columnId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    const response = await this.fetch(this.cellUrl(gridId, rowId, columnId), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from }) });
    const job = response.ok ? startedJob((await response.json()) as Json) : null;
    if (!job) return { failed: `The server refused (HTTP ${response.status})` };
    onJob?.(job);
    const ended = await this.jobs.follow(job, onLine, this.wait);
    return "done" in ended ? { made: true } : ended;
  }

  previewUrl(gridId: string, rowId: string, columnId: string): string {
    return `${this.cellUrl(gridId, rowId, columnId)}/preview`;
  }

  modelUrl(gridId: string, rowId: string, columnId: string): string {
    return `${this.cellUrl(gridId, rowId, columnId)}/model`;
  }

  async stepUrls(gridId: string, rowId: string, columnId: string): Promise<readonly string[]> {
    const steps = `${this.cellUrl(gridId, rowId, columnId)}/steps`;
    const response = await this.fetch(steps);
    const body = (await response.json()) as Json;
    if (!response.ok || !Array.isArray(body)) return [];
    return body.filter((name): name is string => typeof name === "string").map((name) => `${steps}/${encodeURIComponent(name)}`);
  }

  private cellUrl(gridId: string, rowId: string, columnId: string): string {
    return `${this.baseUrl}/${[gridId, rowId, columnId].map(encodeURIComponent).join("/")}`;
  }
}
