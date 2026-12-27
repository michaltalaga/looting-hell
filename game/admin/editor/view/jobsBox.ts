import { DRAFTS_TASK } from "../drafts.ts";
import { CELL_TASK } from "../grids.ts";
import { MAKE_TASK } from "../jobs.ts";
import type { Jobs, JobSummary } from "../jobs.ts";
import type { Place } from "../places.ts";
import { titleOf } from "../schema.ts";
import type { Workspace } from "../workspace.ts";
import { h } from "./dom.ts";
import { jobsList } from "./jobsList.ts";
import type { JobWords } from "./jobsList.ts";
import { SteadyArea } from "./steadyArea.ts";

/** The server's jobs as last read, and the list of them in the sidebar: those this page saw at work, each leading to what it is for. */
export class JobsBox {
  private readonly jobs: Jobs | null;
  private readonly workspace: Workspace;
  private readonly go: (place: Place) => void;
  private readonly area = new SteadyArea(h("section", { className: "jobs", attrs: { "data-testid": "jobs" } }));
  private list: readonly JobSummary[] = [];
  /** Jobs seen at work from this page: only those are listed once they end, so an old job's end isn't news. */
  private readonly watched = new Set<string>();

  constructor(jobs: Jobs | null, workspace: Workspace, go: (place: Place) => void) {
    this.jobs = jobs;
    this.workspace = workspace;
    this.go = go;
    this.element.hidden = true;
  }

  get element(): HTMLElement {
    return this.area.element;
  }

  now(): readonly JobSummary[] {
    return this.list;
  }

  /** Lists a job this page started, however soon it ends. */
  watch(jobId: string): void {
    this.watched.add(jobId);
  }

  /** Reads how the jobs go and says which have ended since the last look; null where there is no answer, as while the server starts again: it is asked again soon. */
  async read(): Promise<readonly JobSummary[] | null> {
    const list = await this.jobs?.list().catch(() => null);
    if (!list) return null;
    const ran = new Set(this.list.filter(({ state }) => state === "running").map(({ id }) => id));
    this.list = list;
    for (const { id, state } of list) if (state === "running") this.watched.add(id);
    return list.filter(({ id, state }) => state !== "running" && ran.has(id));
  }

  draw(): void {
    this.area.draw(JSON.stringify(this.list), () => jobsList(this.list.filter((job) => this.watched.has(job.id) && this.isListed(job)), (job) => this.wordsFor(job)));
    this.element.hidden = this.element.childElementCount === 0;
  }

  /** Whether a job makes something the editor has a place for. A preview that has a model made only to be seen in it says itself how that goes. */
  private isListed(job: JobSummary): boolean {
    return job.task === CELL_TASK || this.workspace.collection(job.collection) !== undefined;
  }

  private wordsFor(job: JobSummary): JobWords {
    if (job.task === CELL_TASK) return this.cellWords(job);
    const collection = this.workspace.collection(job.collection);
    const record = this.workspace.record(job.collection, job.recordId);
    const what = job.task === MAKE_TASK ? collection?.made?.label : job.task === DRAFTS_TASK ? collection?.drafts?.label : job.task;
    const name = record && collection ? titleOf(collection.schema, record, job.recordId) : job.recordId;
    return { title: `${name}: ${what ?? job.task}`, open: record ? () => this.go({ kind: "record", collection: job.collection, id: job.recordId }) : null };
  }

  /** A grid cell's job: named by its row and column, and opening its row's record where the grid shows rows there, else its grid. */
  private cellWords(job: JobSummary): JobWords {
    const grid = this.workspace.content.grids?.find((candidate) => candidate.id === job.collection);
    if (!grid) return { title: `${job.recordId}: ${job.collection}`, open: null };
    const content = this.workspace.snapshot();
    const [row = "", column = ""] = job.recordId.split("/");
    const rowLabel = grid.rows(content).find((item) => item.id === row)?.label ?? row;
    const columnLabel = grid.columns(content).find((item) => item.id === column)?.label ?? column;
    const onRecord = grid.rowsOnRecords;
    const place: Place = onRecord ? { kind: "record", collection: onRecord.collection, id: row } : { kind: "grid", id: grid.id };
    return { title: `${rowLabel} · ${columnLabel}: ${onRecord?.label ?? grid.label}`, open: () => this.go(place) };
  }
}
