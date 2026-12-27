import { MAKE_TASK } from "../jobs.ts";
import type { JobSummary } from "../jobs.ts";
import type { Json } from "../json.ts";
import type { MadeFiles } from "../madeFiles.ts";
import type { Workspace } from "../workspace.ts";
import { h } from "./dom.ts";
import { madeFileBar } from "./madeFileBar.ts";
import { WorkNow } from "./making.ts";
import type { JobsHost, MakingPart } from "./making.ts";
import { SteadyArea } from "./steadyArea.ts";
import { tellOfJob } from "./tellOfJob.ts";

export interface MadeHost extends JobsHost {
  /** Called when files were made or read anew, for all that shows them. */
  madeChanged(): void;
}

/** The files made from records, one each, such as a prop's model: what each was made from, the bar that says how the shown record's stands, and the making of one. */
export class MadeRecords implements MakingPart {
  private readonly files: MadeFiles;
  private readonly workspace: Workspace;
  private readonly host: MadeHost;
  /** What each record's file was made from, by collection, and a number that changes when one is made again. */
  private readonly madeFrom = new Map<string, ReadonlyMap<string, Json>>();
  private readonly versions = new Map<string, number>();
  private readonly making: WorkNow;
  private bar: { readonly area: SteadyArea; readonly collectionId: string; readonly recordId: string } | null = null;

  constructor(files: MadeFiles, workspace: Workspace, host: MadeHost) {
    this.files = files;
    this.workspace = workspace;
    this.host = host;
    this.making = new WorkNow(MAKE_TASK, host);
  }

  /** Reads what every file was made from. */
  async readAll(): Promise<void> {
    for (const { id, made } of this.workspace.content.collections) if (made) this.madeFrom.set(id, await this.files.madeFrom(id));
  }

  isMade(collectionId: string, recordId: string): boolean {
    return this.madeFrom.get(collectionId)?.has(recordId) === true;
  }

  /** Where a record's file is read, another address once it was made again; null while none has been made. */
  urlOf(collectionId: string, recordId: string): string | null {
    return this.isMade(collectionId, recordId) ? `${this.files.fileUrl(collectionId, recordId)}?v=${this.versions.get(`${collectionId}/${recordId}`) ?? 0}` : null;
  }

  /** How the file of the record shown stands, and the button that makes it: drawn again as edits change what it would be made from. */
  barFor(collectionId: string, recordId: string): HTMLElement {
    const area = new SteadyArea(h("div", { className: "made", attrs: { "data-testid": "made" } }));
    this.bar = { area, collectionId, recordId };
    this.draw();
    return area.element;
  }

  draw(): void {
    if (!this.bar) return;
    const { area, collectionId, recordId } = this.bar;
    const made = this.workspace.collection(collectionId)?.made;
    const record = this.workspace.record(collectionId, recordId);
    if (!made || !record) return;
    const what = made.madeFrom(record);
    const [madeFrom, now] = [this.madeFrom.get(collectionId)?.get(recordId), this.making.of(`${collectionId}/${recordId}`)];
    area.draw(JSON.stringify([what, madeFrom, now]), () => madeFileBar(made, what, madeFrom, now, () => void this.make(collectionId, recordId)));
  }

  leave(): void {
    this.bar = null;
  }

  forgetEnded(): void {
    this.making.forgetEnded();
  }

  /** Makes a record's file from what it gives now, showing the tool's lines as they come. Other records' files can be made meanwhile. */
  async make(collectionId: string, recordId: string): Promise<void> {
    const record = this.workspace.record(collectionId, recordId);
    const what = record && this.workspace.collection(collectionId)?.made?.madeFrom(record);
    const key = `${collectionId}/${recordId}`;
    if (this.making.of(key)?.busy || !what || !("from" in what)) return;
    const made = await tellOfJob((onLine) => this.files.make(collectionId, recordId, what.from, onLine, (job) => this.host.watch(job)), "Made.", (now) => {
      this.making.tell(key, now);
      this.draw();
    });
    if (made) await this.take(collectionId, recordId, true);
    this.host.madeChanged();
    await this.host.afterMake();
  }

  async jobEnded({ task, state, collection, recordId }: JobSummary): Promise<void> {
    if (task !== MAKE_TASK || state !== "done") return;
    await this.take(collection, recordId, false);
    this.host.madeChanged();
  }

  /** Reads again what a collection's files were made from; a record's file is read anew when it was made again, or made from something else. */
  private async take(collectionId: string, recordId: string, madeAgain: boolean): Promise<void> {
    const before = JSON.stringify(this.madeFrom.get(collectionId)?.get(recordId));
    this.madeFrom.set(collectionId, await this.files.madeFrom(collectionId));
    const key = `${collectionId}/${recordId}`;
    if (madeAgain || JSON.stringify(this.madeFrom.get(collectionId)?.get(recordId)) !== before) this.versions.set(key, (this.versions.get(key) ?? 0) + 1);
  }
}
