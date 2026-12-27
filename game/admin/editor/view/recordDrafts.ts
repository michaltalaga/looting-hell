import { DRAFTS_TASK } from "../drafts.ts";
import type { Drafts } from "../drafts.ts";
import type { JobSummary } from "../jobs.ts";
import { messageOf } from "../messageOf.ts";
import type { Workspace } from "../workspace.ts";
import { h } from "./dom.ts";
import { draftsBox } from "./draftsBox.ts";
import { WorkNow } from "./making.ts";
import type { JobsHost, MakingPart } from "./making.ts";
import { SteadyArea } from "./steadyArea.ts";
import { tellOfJob } from "./tellOfJob.ts";

export interface DraftsHost extends JobsHost {
  /** Puts a draft that was kept as a source file in the record's field. */
  putInUse(collectionId: string, recordId: string, field: string, file: string): Promise<void>;
}

/** The drafts of records, such as the pictures one is picked from: the shown record's, read from the server the first time, the making of more, and the one that is kept. */
export class RecordDrafts implements MakingPart {
  private readonly drafts: Drafts;
  private readonly workspace: Workspace;
  private readonly host: DraftsHost;
  /** Each record's drafts as last read, and the records whose drafts are being read. */
  private readonly lists = new Map<string, readonly string[]>();
  private readonly reading = new Set<string>();
  private readonly making: WorkNow;
  private box: { readonly area: SteadyArea; readonly collectionId: string; readonly recordId: string } | null = null;

  constructor(drafts: Drafts, workspace: Workspace, host: DraftsHost) {
    this.drafts = drafts;
    this.workspace = workspace;
    this.host = host;
    this.making = new WorkNow(DRAFTS_TASK, host);
  }

  /** The drafts of the record shown, drawn again as edits and jobs change them. */
  boxFor(collectionId: string, recordId: string): HTMLElement {
    const area = new SteadyArea(h("section", { className: "drafts", attrs: { "data-testid": "drafts" } }));
    this.box = { area, collectionId, recordId };
    this.draw();
    return area.element;
  }

  draw(): void {
    if (!this.box) return;
    const { area, collectionId, recordId } = this.box;
    const of = this.workspace.collection(collectionId)?.drafts;
    const record = this.workspace.record(collectionId, recordId);
    if (!of || !record) return;
    const key = `${collectionId}/${recordId}`;
    const listed = this.lists.get(key);
    if (!listed) void this.read(collectionId, recordId);
    const what = of.draftFrom(record);
    const shown = {
      cannot: "cannot" in what ? what.cannot : null,
      making: this.making.of(key),
      drafts: (listed ?? []).map((id) => ({ id, url: this.drafts.url(collectionId, recordId, id) })),
    };
    area.draw(JSON.stringify(shown), () => draftsBox(of, shown, () => void this.make(collectionId, recordId), (draft) => void this.keep(collectionId, recordId, draft)));
  }

  leave(): void {
    this.box = null;
  }

  forgetEnded(): void {
    this.making.forgetEnded();
  }

  async jobEnded({ task, collection, recordId }: JobSummary): Promise<void> {
    if (task === DRAFTS_TASK) await this.read(collection, recordId);
  }

  private async read(collectionId: string, recordId: string): Promise<void> {
    const key = `${collectionId}/${recordId}`;
    if (this.reading.has(key)) return;
    this.reading.add(key);
    try {
      this.lists.set(key, await this.drafts.list(collectionId, recordId));
    } catch (error) {
      this.lists.set(key, []);
      this.making.tell(key, { busy: false, line: `The drafts couldn't be read: ${messageOf(error)}` });
    } finally {
      this.reading.delete(key);
    }
    this.draw();
  }

  /** Makes more of a record's drafts from what it gives now, and lists them when they are made. */
  private async make(collectionId: string, recordId: string): Promise<void> {
    const record = this.workspace.record(collectionId, recordId);
    const what = record && this.workspace.collection(collectionId)?.drafts?.draftFrom(record);
    const key = `${collectionId}/${recordId}`;
    if (this.making.of(key)?.busy || !what || !("from" in what)) return;
    await tellOfJob((onLine) => this.drafts.make(collectionId, recordId, what.from, onLine, (job) => this.host.watch(job)), "Pick one to use.", (now) => {
      this.making.tell(key, now);
      this.draw();
    });
    await this.read(collectionId, recordId);
    await this.host.afterMake();
  }

  /** Keeps a draft as the record's source file, in the field its drafts go into. */
  private async keep(collectionId: string, recordId: string, draft: string): Promise<void> {
    const field = this.workspace.collection(collectionId)?.drafts?.field;
    const key = `${collectionId}/${recordId}`;
    if (!field) return;
    try {
      const kept = await this.drafts.keep(collectionId, recordId, draft);
      this.making.tell(key, { busy: false, line: "In use." });
      await this.host.putInUse(collectionId, recordId, field, kept);
    } catch (error) {
      this.making.tell(key, { busy: false, line: `Not used: ${messageOf(error)}` });
      this.draw();
    }
  }
}
