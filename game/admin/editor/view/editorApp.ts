import type { AfterSave } from "../afterSave.ts";
import { blankValue } from "../blank.ts";
import type { ComparisonSort } from "../comparison.ts";
import { DRAFTS_TASK } from "../drafts.ts";
import type { Drafts } from "../drafts.ts";
import { CELL_TASK } from "../grids.ts";
import type { FactoryGrid, GridCells } from "../grids.ts";
import { MAKE_TASK } from "../jobs.ts";
import type { JobSummary, Jobs } from "../jobs.ts";
import { asArray, idOf, isJsonObject, textOf } from "../json.ts";
import type { Json } from "../json.ts";
import type { ItemPictures } from "../itemPictures.ts";
import type { MadeFiles } from "../madeFiles.ts";
import { menuTree } from "../menu.ts";
import type { MenuRecords } from "../menu.ts";
import type { ModelView, ModelViewMaker } from "../modelView.ts";
import { MemoryOpenSections } from "../openSections.ts";
import type { OpenSections } from "../openSections.ts";
import { getAt } from "../paths.ts";
import type { Path } from "../paths.ts";
import type { PictureColours } from "../pictureColours.ts";
import { isShown } from "../schema.ts";
import type { ColorsField, Comparison, ListField, PanelView, RecordPanel } from "../schema.ts";
import type { SourceFiles } from "../sourceFiles.ts";
import type { Workspace } from "../workspace.ts";
import { ChosenList } from "./chosenList.ts";
import { comparisonTable } from "./comparisonTable.ts";
import type { ItemPlace, Place, PlaceKeeper } from "../places.ts";
import { button, h } from "./dom.ts";
import { draftsBox } from "./draftsBox.ts";
import type { EditTarget } from "./editTarget.ts";
import { drawInPlace } from "./drawInPlace.ts";
import { GridBoard } from "./gridBoard.ts";
import { itemPage } from "./itemPage.ts";
import { jobsList } from "./jobsList.ts";
import type { JobWords } from "./jobsList.ts";
import { madeFileBar } from "./madeFileBar.ts";
import type { MakingNow } from "./madeFileBar.ts";
import { pageLinks } from "./pageLinks.ts";
import type { PageLink } from "./pageLinks.ts";
import { recordPage } from "./recordPage.ts";
import type { PageSection, RowLook } from "./recordPage.ts";
import { SideMenu } from "./sideMenu.ts";
import type { Tabs } from "./tabs.ts";

/** Said in place of what an address names but the content hasn't, or no longer. */
const GONE = "This record isn't there any more.";

export { placeFromHash, placeToHash } from "../places.ts";
export type { Place, PlaceKeeper } from "../places.ts";

/**
 * What is drawn beside a record or in sections of its page, such as 3D views, kept while that record is
 * shown so they aren't built again on every redraw: the panels the game gives, and the 3D view of the
 * models its grids made.
 */
interface RecordExtras {
  readonly key: string;
  readonly aside: readonly HTMLElement[];
  /** Whether what stands beside the fields is what the page is mostly looked at for. */
  readonly large: boolean;
  readonly sections: readonly PageSection[];
  readonly viewer: { readonly host: HTMLElement; readonly view: ModelView; readonly grids: readonly FactoryGrid[] } | null;
  readonly stops: (() => void)[];
}

/** What shows one page of the editor over something else, such as the game: the page then has no menu, and is left when done with. */
export interface EditorFrame {
  /** Puts the editor away, telling whether anything was saved in it. */
  close(saved: boolean): void;
}

/** What the local server does for the page, where there is one: makes files, runs jobs, keeps source files. */
export interface EditorServices {
  readonly afterSave?: AfterSave | null;
  readonly frame?: EditorFrame | null;
  readonly made?: MadeFiles | null;
  readonly jobs?: Jobs | null;
  readonly files?: SourceFiles | null;
  readonly drafts?: Drafts | null;
  /** The cells of the grids the game gives, made in bulk. */
  readonly grids?: GridCells | null;
  /** The tool's other pages, linked from the bar. */
  readonly links?: readonly PageLink[];
  /** Where the folding sections left open are kept; for this page only when not given. */
  readonly sections?: OpenSections;
  /** Makes the 3D view a record's page shows the models of its grids' cells in, such as its fighters. */
  readonly viewer?: ModelViewMaker;
  /** Takes pictures of a list's items, for picking what a new one starts as. */
  readonly pictures?: ItemPictures;
  /** Reads a picture's colours, for colours taken from a record's picture when another is put there. */
  readonly colours?: PictureColours | null;
}

/**
 * The editor's page: a bar with the buttons that save and discard edits, a list of everything that can be edited,
 * the problems the game's checks find, and the record or comparison being edited, with the
 * file made from it and a panel beside it where the game gives them.
 */
export class EditorApp {
  private readonly workspace: Workspace;
  private readonly places: PlaceKeeper;
  private readonly made: MadeFiles | null;
  private readonly jobs: Jobs | null;
  private readonly files: SourceFiles | null;
  private readonly drafts: Drafts | null;
  private readonly colours: PictureColours | null;
  private readonly links: readonly PageLink[];
  private readonly afterSave: AfterSave | null;
  private readonly frame: EditorFrame | null;
  /** How many times something was saved from this page. */
  private saves = 0;
  /** Whether what the last save asks for couldn't be done, and may be tried again. */
  private isUnfinished = false;
  private readonly bar = h("header", { className: "bar" });
  private readonly sidebar = h("nav", { className: "sidebar" });
  private readonly problems = h("section", { className: "problems", attrs: { "data-testid": "problems" } });
  private readonly main = h("main", { className: "main" });
  private madeBar: HTMLElement | null = null;
  private status = "";
  private sort: ComparisonSort | null = null;
  /** What each record's made file was made from, by collection, and a number that changes when one is made again. */
  private readonly madeFrom = new Map<string, ReadonlyMap<string, Json>>();
  private readonly madeVersions = new Map<string, number>();
  /** Files being made from this page, or made last, by record. */
  private readonly making = new Map<string, MakingNow>();
  private readonly panelListeners = new Set<() => void>();
  private extras: RecordExtras | null = null;
  /** The item the user turned to last in each list of the record shown, by the list's key, for the panels that show one. */
  private readonly previewed = new Map<string, string>();
  private readonly viewer: ModelViewMaker | null;
  private readonly pictures: ItemPictures | null;
  /** The menu on the left, and the tabs of the record shown, where it has them. */
  private readonly menu: SideMenu;
  private tabs: Tabs | null = null;
  /** The server's jobs as last read, and the list of them in the sidebar, drawn again only when they change. */
  private jobList: readonly JobSummary[] = [];
  /** Jobs seen at work from this page: only those are listed once they end, so an old job's end isn't news. */
  private readonly watched = new Set<string>();
  private readonly jobsBox = h("section", { className: "jobs", attrs: { "data-testid": "jobs" } });
  private jobsShown = "";
  /** What the made bar shows now, so it is drawn again only when that changes: a bar drawn again under the pointer loses its click. */
  private madeBarShown = "";
  /** The shown record's drafts, while its draft field is shown, drawn again only when what it shows changes. */
  private draftsArea: HTMLElement | null = null;
  private draftsShown = "";
  /** Each record's drafts as last read, drafts being made from this page, and the records whose drafts are being read. */
  private readonly draftLists = new Map<string, readonly string[]>();
  private readonly drafting = new Map<string, MakingNow>();
  private readonly readingDrafts = new Set<string>();
  /** The grids' cells and the grid page, where the local server makes them. */
  private readonly gridBoard: GridBoard | null;
  private readonly sections: OpenSections;

  constructor(workspace: Workspace, places: PlaceKeeper, services: EditorServices = {}) {
    this.workspace = workspace;
    this.places = places;
    this.made = services.made ?? null;
    this.jobs = services.jobs ?? null;
    this.files = services.files ?? null;
    this.drafts = services.drafts ?? null;
    this.colours = services.colours ?? null;
    this.links = services.links ?? [];
    this.afterSave = services.afterSave ?? null;
    this.frame = services.frame ?? null;
    this.sections = services.sections ?? new MemoryOpenSections();
    this.viewer = services.viewer ?? null;
    this.pictures = services.pictures ?? null;
    this.gridBoard = services.grids
      ? new GridBoard(services.grids, {
        content: () => workspace.snapshot(),
        jobs: () => this.jobList,
        watch: this.watch,
        afterMake: () => this.readJobs(),
        sections: this.sections,
        openRecord: (collection, id) => this.go({ kind: "record", collection, id }),
        cellsChanged: () => this.tellPanels(),
        bringForward: (section) => this.tabs?.bringForward(section),
      })
      : null;
    this.menu = new SideMenu({
      nodes: () => menuTree({ content: workspace.content, records: workspace.snapshot(), grids: this.gridBoard ? (workspace.content.grids ?? []) : [], isUnsaved: (collection, record) => workspace.isUnsaved(collection, record) }),
      here: () => this.place(),
      go: (place) => this.go(place),
      itemLabel: (records) => records.itemLabel ?? workspace.collection(records.collection)?.itemLabel ?? records.collection,
      add: (records, name) => this.add(records, name),
      sections: this.sections,
    });
  }

  mount(root: HTMLElement): () => void {
    this.jobsBox.hidden = this.jobsBox.childElementCount === 0;
    this.sidebar.replaceChildren(this.jobsBox, this.menu.element);
    root.replaceChildren(this.bar, h("div", { className: this.frame ? "body framed" : "body" }, this.frame ? null : this.sidebar, h("div", { className: "content" }, this.problems, this.main)));
    const stop = this.workspace.onChange(() => this.drawChrome());
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void this.save();
      }
      if (event.key === "Escape" && !(event.target instanceof HTMLInputElement) && this.workspace.unsavedCount() === 0) this.leave();
    };
    root.ownerDocument.addEventListener("keydown", onKey);
    this.drawChrome();
    this.menu.reveal();
    this.drawMain();
    return () => {
      stop();
      root.ownerDocument.removeEventListener("keydown", onKey);
      this.stopExtras();
    };
  }

  /** Reads what every made file was made from, for each collection that has them: before mounting, so the first page drawn knows. */
  async readMadeFiles(): Promise<void> {
    await this.gridBoard?.readAll(this.workspace.content.grids ?? []);
    const made = this.made;
    if (!made) return;
    for (const collection of this.workspace.content.collections.filter((candidate) => candidate.made)) this.madeFrom.set(collection.id, await made.madeFrom(collection.id));
    this.madeChanged();
  }

  /** Makes a record's file from what it gives now, showing the tool's lines as they come. Other records' files can be made meanwhile. */
  async make(collectionId: string, recordId: string): Promise<void> {
    const collection = this.workspace.collection(collectionId);
    const record = this.workspace.record(collectionId, recordId);
    const what = record && collection?.made?.madeFrom(record);
    const key = `${collectionId}/${recordId}`;
    if (!this.made || this.makingNow(collectionId, recordId)?.busy || !what || !("from" in what)) return;
    this.making.set(key, { busy: true, line: "Starting…" });
    this.drawMadeBar();
    const result = await this.made.make(collectionId, recordId, what.from, (line) => {
      this.making.set(key, { busy: true, line });
      this.drawMadeBar();
    }, this.watch);
    this.making.set(key, { busy: false, line: "made" in result ? "Made." : `Failed: ${result.failed}` });
    if ("made" in result) await this.takeMade(collectionId, recordId, true);
    this.madeChanged();
    await this.readJobs();
  }

  /** Lists a job this page started, however soon it ends. */
  private readonly watch = (jobId: string) => void this.watched.add(jobId);

  /**
   * Reads the server's jobs and lists them, and takes in a file whose job ended since the last look,
   * as after the page was opened again while it was being made.
   */
  async readJobs(): Promise<void> {
    if (!this.jobs) return;
    const before = this.jobList;
    this.jobList = await this.jobs.list();
    for (const job of this.jobList) if (job.state === "running") this.watched.add(job.id);
    const ended = this.jobList.filter((job) => job.task === MAKE_TASK && job.state === "done" && before.some((old) => old.id === job.id && old.state === "running"));
    for (const job of ended) await this.takeMade(job.collection, job.recordId, false);
    if (ended.length > 0) this.madeChanged();
    const drafted = this.jobList.filter((job) => job.task === DRAFTS_TASK && job.state !== "running" && before.some((old) => old.id === job.id && old.state === "running"));
    for (const job of drafted) await this.readDrafts(job.collection, job.recordId);
    const cells = this.jobList.filter((job) => job.task === CELL_TASK && job.state === "done" && before.some((old) => old.id === job.id && old.state === "running"));
    for (const job of cells) await this.gridBoard?.jobEnded(job);
    this.drawJobs();
    this.drawMadeBar();
    this.drawDrafts();
    this.gridBoard?.draw();
  }

  /** Reads again what a collection's files were made from; a record's file is read anew when it was made again, or made from something else. */
  private async takeMade(collectionId: string, recordId: string, madeAgain: boolean): Promise<void> {
    if (!this.made) return;
    const before = JSON.stringify(this.madeFrom.get(collectionId)?.get(recordId));
    this.madeFrom.set(collectionId, await this.made.madeFrom(collectionId));
    const key = `${collectionId}/${recordId}`;
    if (madeAgain || JSON.stringify(this.madeFrom.get(collectionId)?.get(recordId)) !== before) this.madeVersions.set(key, (this.madeVersions.get(key) ?? 0) + 1);
  }

  /** A record's file being made: from this page, or by a job this page didn't start. */
  private makingNow(collectionId: string, recordId: string): MakingNow | null {
    const job = this.jobList.find((candidate) => candidate.collection === collectionId && candidate.recordId === recordId && candidate.task === MAKE_TASK && candidate.state === "running");
    return this.making.get(`${collectionId}/${recordId}`) ?? (job ? { busy: true, line: job.lines.at(-1) ?? "Starting…" } : null);
  }

  private drawJobs(): void {
    const shown = JSON.stringify(this.jobList);
    if (shown === this.jobsShown) return;
    this.jobsShown = shown;
    const items = jobsList(
      this.jobList.filter((job) => this.watched.has(job.id) && this.isListed(job)),
      (job) => this.jobWords(job),
    );
    this.jobsBox.hidden = items.length === 0;
    this.jobsBox.replaceChildren(...items);
  }

  /** Whether a job makes something the editor has a place for. A preview that has a model made only to be seen in it says itself how that goes. */
  private isListed(job: JobSummary): boolean {
    return job.task === CELL_TASK || this.workspace.collection(job.collection) !== undefined;
  }

  private jobWords(job: JobSummary): JobWords {
    if (job.task === CELL_TASK) return this.cellJobWords(job);
    const collection = this.workspace.collection(job.collection);
    const record = this.workspace.record(job.collection, job.recordId);
    const what = job.task === MAKE_TASK ? collection?.made?.label : job.task === DRAFTS_TASK ? collection?.drafts?.label : job.task;
    const name = record && collection ? textOf(record[collection.schema.titleKey], job.recordId) : job.recordId;
    return { title: `${name}: ${what ?? job.task}`, open: record ? () => this.go({ kind: "record", collection: job.collection, id: job.recordId }) : null };
  }

  /** A grid cell's job: named by its row and column, and opening its row's record where the grid shows rows there, else its grid. */
  private cellJobWords(job: JobSummary): JobWords {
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

  /** Shows another place, as after a click in the list or a change of the address. */
  go(place: Place): void {
    this.places.set(place);
    this.sort = null;
    this.status = "";
    for (const [key, making] of this.making) if (!making.busy) this.making.delete(key);
    for (const [key, drafting] of this.drafting) if (!drafting.busy) this.drafting.delete(key);
    this.gridBoard?.forgetEnded();
    this.drawChrome();
    this.menu.reveal();
    this.drawMain();
  }

  async save(): Promise<void> {
    const result = await this.workspace.save();
    if (result.kind === "saved") this.status = result.count === 0 ? "Saved." : result.count === 1 ? "Saved 1 file change." : `Saved ${result.count} file changes.`;
    else if (result.kind === "refused") this.status = "Not saved: fix the problems first.";
    else this.status = `Not saved: ${result.error}`;
    this.drawChrome();
    if (result.kind === "saved" && (result.count > 0 || this.isUnfinished)) await this.follow(this.status);
  }

  /** Has done what a save asks for, telling how it goes, then leaves a page shown over something else, unless there is more to save by then. */
  private async follow(saved: string): Promise<void> {
    const save = (this.saves += 1);
    this.isUnfinished = false;
    const tell = (words: string) => {
      if (save !== this.saves) return;
      this.status = words;
      this.drawBar();
    };
    const failed = await (this.afterSave?.run(tell) ?? Promise.resolve(null)).catch(messageOf);
    if (save === this.saves) this.isUnfinished = failed !== null;
    tell(failed === null ? saved : `Saved, but not all of it shows yet: ${failed}`);
    if (failed === null && save === this.saves && this.workspace.unsavedCount() === 0) this.leave();
  }

  /** Leaves a page shown over something else, dropping what isn't saved. */
  private leave(): void {
    this.frame?.close(this.saves > 0);
  }

  /** Goes back to what was last saved, and to the first page where the one shown was of something never saved. */
  discard(): void {
    this.status = "";
    this.workspace.discard();
    const [place, first] = [this.place(), this.firstPlace()];
    const isGone = place?.kind === "record" && !this.workspace.record(place.collection, place.id);
    if (isGone && first) this.go(first);
    else this.drawMain();
  }

  private bringBack(): void {
    this.workspace.bringBack();
    this.drawMain();
  }

  private place(): Place | null {
    return this.places.get() ?? this.firstPlace();
  }

  private firstPlace(): Place | null {
    const [comparison] = this.workspace.content.comparisons;
    if (comparison) return { kind: "comparison", id: comparison.id };
    const collection = this.workspace.content.collections.find((candidate) => this.workspace.records(candidate.id).length > 0);
    const [record] = collection ? this.workspace.records(collection.id) : [];
    return collection && record ? { kind: "record", collection: collection.id, id: idOf(record) } : null;
  }

  /** The bar, the menu and the problems: drawn again on every edit, since they hold no inputs being typed in. */
  private drawChrome(): void {
    this.drawBar();
    this.menu.draw();
    this.drawProblems();
    this.drawMadeBar();
    this.drawDrafts();
    this.gridBoard?.draw();
  }

  private madeChanged(): void {
    this.drawChrome();
    this.tellPanels();
  }

  private tellPanels(): void {
    for (const listener of [...this.panelListeners]) listener();
  }

  /** The state of the shown record's made file and the button that makes it, drawn again as edits change what it would be made from. */
  private drawMadeBar(): void {
    const place = this.place();
    if (!this.madeBar || place?.kind !== "record") return;
    const collection = this.workspace.collection(place.collection);
    const record = this.workspace.record(place.collection, place.id);
    if (!collection?.made || !record) return;
    const what = collection.made.madeFrom(record);
    const shown = JSON.stringify([place, what, this.madeFrom.get(place.collection)?.get(place.id), this.makingNow(place.collection, place.id)]);
    if (shown === this.madeBarShown && this.madeBar.hasChildNodes()) return;
    this.madeBarShown = shown;
    this.madeBar.replaceChildren(...madeFileBar(collection.made, what, this.madeFrom.get(place.collection)?.get(place.id), this.makingNow(place.collection, place.id), () => void this.make(place.collection, place.id)));
  }

  /** The shown record's drafts: read from the server the first time, then drawn again as edits and jobs change them. */
  private drawDrafts(): void {
    const place = this.place();
    if (!this.draftsArea || !this.drafts || place?.kind !== "record") return;
    const collection = this.workspace.collection(place.collection);
    const record = this.workspace.record(place.collection, place.id);
    if (!collection?.drafts || !record) return;
    const key = `${place.collection}/${place.id}`;
    const listed = this.draftLists.get(key);
    if (!listed) void this.readDrafts(place.collection, place.id);
    const what = collection.drafts.draftFrom(record);
    const drafts = this.drafts;
    const shown = {
      cannot: "cannot" in what ? what.cannot : null,
      making: this.draftingNow(place.collection, place.id),
      drafts: (listed ?? []).map((id) => ({ id, url: drafts.url(place.collection, place.id, id) })),
    };
    const words = JSON.stringify([place, shown]);
    if (words === this.draftsShown && this.draftsArea.hasChildNodes()) return;
    this.draftsShown = words;
    this.draftsArea.replaceChildren(...draftsBox(collection.drafts, shown, () => void this.makeDrafts(place.collection, place.id), (draft) => void this.keepDraft(place.collection, place.id, draft)));
  }

  /** A record's drafts being made: from this page, or by a job this page didn't start. */
  private draftingNow(collectionId: string, recordId: string): MakingNow | null {
    const job = this.jobList.find((candidate) => candidate.collection === collectionId && candidate.recordId === recordId && candidate.task === DRAFTS_TASK && candidate.state === "running");
    return this.drafting.get(`${collectionId}/${recordId}`) ?? (job ? { busy: true, line: job.lines.at(-1) ?? "Starting…" } : null);
  }

  private async readDrafts(collectionId: string, recordId: string): Promise<void> {
    const key = `${collectionId}/${recordId}`;
    if (!this.drafts || this.readingDrafts.has(key)) return;
    this.readingDrafts.add(key);
    try {
      this.draftLists.set(key, await this.drafts.list(collectionId, recordId));
    } catch (error) {
      this.draftLists.set(key, []);
      this.drafting.set(key, { busy: false, line: `The drafts couldn't be read: ${messageOf(error)}` });
    } finally {
      this.readingDrafts.delete(key);
    }
    this.drawDrafts();
  }

  /** Makes more of a record's drafts from what it gives now, and lists them when they are made. */
  async makeDrafts(collectionId: string, recordId: string): Promise<void> {
    const collection = this.workspace.collection(collectionId);
    const record = this.workspace.record(collectionId, recordId);
    const what = record && collection?.drafts?.draftFrom(record);
    const key = `${collectionId}/${recordId}`;
    if (!this.drafts || this.draftingNow(collectionId, recordId)?.busy || !what || !("from" in what)) return;
    this.drafting.set(key, { busy: true, line: "Starting…" });
    this.drawDrafts();
    const result = await this.drafts.make(collectionId, recordId, what.from, (line) => {
      this.drafting.set(key, { busy: true, line });
      this.drawDrafts();
    }, this.watch);
    this.drafting.set(key, { busy: false, line: "made" in result ? "Pick one to use." : `Failed: ${result.failed}` });
    await this.readDrafts(collectionId, recordId);
    await this.readJobs();
  }

  /** Keeps a draft as the record's source file, in the field its drafts go into. */
  async keepDraft(collectionId: string, recordId: string, draft: string): Promise<void> {
    const field = this.workspace.collection(collectionId)?.drafts?.field;
    const key = `${collectionId}/${recordId}`;
    if (!this.drafts || !field) return;
    try {
      const kept = await this.drafts.keep(collectionId, recordId, draft);
      this.drafting.set(key, { busy: false, line: "In use." });
      this.workspace.edit(collectionId, recordId, [field], kept);
      this.drawMain();
      await this.takeColours(collectionId, recordId, [field], kept);
    } catch (error) {
      this.drafting.set(key, { busy: false, line: `Not used: ${messageOf(error)}` });
      this.drawDrafts();
    }
  }

  /** Takes the colours of a picture just put in a record's file field into the colours fields that follow it, keeping the old ones where it can't be read. */
  async takeColours(collectionId: string, recordId: string, path: Path, file: string): Promise<void> {
    const fields = path.length === 1 ? (this.workspace.collection(collectionId)?.schema.fields ?? []) : [];
    const following = fields.filter((field): field is ColorsField => field.kind === "colors" && field.fromPicture?.key === path[0]);
    if (!this.colours || !this.files || following.length === 0) return;
    for (const field of following) {
      try {
        const taken = await this.colours.coloursOf(this.files.url(file), field.fromPicture?.count ?? 0);
        if (taken.length > 0) this.workspace.edit(collectionId, recordId, [field.key], [...taken]);
      } catch (error) {
        this.status = `The picture's colours couldn't be read: ${messageOf(error)}`;
      }
    }
    this.drawChrome();
    this.drawMain();
  }

  private drawBar(): void {
    const unsaved = this.workspace.unsavedCount();
    const problems = this.workspace.problems().length;
    const isRetry = this.isUnfinished && unsaved === 0;
    const save = button(isRetry ? "Try again" : "Save", () => void this.save(), { className: "primary", attrs: { "aria-keyshortcuts": "Control+S" } });
    save.disabled = (unsaved === 0 && !isRetry) || problems > 0;
    const back = this.frame
      ? [button(unsaved > 0 ? "Cancel" : "Close", () => this.leave())]
      : unsaved > 0
      ? [button("Discard", () => this.discard(), { attrs: { title: "Goes back to what was last saved, on every page" } })]
      : this.workspace.canBringBack
      ? [button("Undo discard", () => this.bringBack())]
      : [];
    this.bar.replaceChildren(
      h("h1", {}, this.frame ? this.placeName() : this.workspace.content.title),
      ...(this.frame ? [] : pageLinks(this.links)),
      h("span", { className: "status", attrs: { "data-testid": "status", role: "status" } }, this.status),
      h("span", { className: unsaved > 0 ? "unsaved" : "unsaved none", attrs: { "data-testid": "unsaved" } }, unsaved === 0 ? "All saved" : unsaved === 1 ? "1 unsaved change" : `${unsaved} unsaved changes`),
      ...back,
      save,
    );
  }

  /** What the record shown is called, over a page that has no menu to tell where it is. */
  private placeName(): string {
    const place = this.place();
    const record = place?.kind === "record" ? this.workspace.record(place.collection, place.id) : undefined;
    return place?.kind === "record" ? textOf(record?.[this.workspace.collection(place.collection)?.schema.titleKey ?? ""], place.id) : this.workspace.content.title;
  }

  private drawProblems(): void {
    const problems = this.workspace.problems();
    this.problems.hidden = problems.length === 0;
    this.problems.replaceChildren(h("h2", {}, problems.length === 1 ? "1 problem" : `${problems.length} problems`), h("ul", {}, ...problems.map((problem) => h("li", {}, problem))));
  }

  /** Adds a record to a line of the menu: where that lists only those with a value, such as weapons, the new one gets it at its plainest. */
  private add(records: MenuRecords, name: string): void {
    const { collection, only } = records;
    const id = idOf(this.workspace.add(collection, name));
    const field = only?.has ? this.workspace.collection(collection)?.schema.fields.find((candidate) => candidate.key === only.key) : undefined;
    if (field) this.workspace.edit(collection, id, [field.key], blankValue(field));
    this.go({ kind: "record", collection, id });
  }

  /** The main area: drawn again only when inputs come or go, so typing never loses its place. */
  private drawMain(): void {
    drawInPlace(this.main, () => this.drawPlace());
  }

  private drawPlace(): void {
    const place = this.place();
    const comparison = place?.kind === "comparison" ? this.workspace.content.comparisons.find((candidate) => candidate.id === place.id) : undefined;
    const grid = place?.kind === "grid" && this.gridBoard ? this.workspace.content.grids?.find((candidate) => candidate.id === place.id) : undefined;
    this.madeBar = null;
    this.draftsArea = null;
    this.tabs = null;
    this.gridBoard?.leave();
    if (comparison) this.main.replaceChildren(this.comparisonView(comparison));
    else if (grid && this.gridBoard) this.main.replaceChildren(this.gridBoard.view(grid));
    else if (place?.kind === "record") this.main.replaceChildren(place.item ? this.itemView(place.collection, place.id, place.item) : this.recordView(place.collection, place.id));
    else this.main.replaceChildren(h("p", { className: "muted" }, "Nothing to edit."));
    if (place?.kind !== "record") this.stopExtras();
    this.drawMadeBar();
    this.drawDrafts();
  }

  private comparisonView(comparison: Comparison): HTMLElement {
    const onSort = (sort: ComparisonSort) => {
      this.sort = sort;
      this.drawMain();
    };
    return h("div", { className: "view" }, h("h2", { className: "view-title" }, comparison.label), comparisonTable(this.workspace, comparison, this.sort, onSort, () => this.drawMain()));
  }

  private recordView(collectionId: string, recordId: string): HTMLElement {
    const collection = this.workspace.collection(collectionId);
    const record = this.workspace.record(collectionId, recordId);
    if (!collection || !record) return h("p", { className: "muted" }, GONE);
    const target = this.targetOf(collectionId, recordId);
    if (collection.made && this.made) this.madeBar = h("div", { className: "made", attrs: { "data-testid": "made" } });
    const draftField = collection.drafts ? collection.schema.fields.find((field) => field.key === collection.drafts?.field) : undefined;
    if (this.drafts && draftField && isShown(draftField, { holder: record, fields: collection.schema.fields, record })) this.draftsArea = h("section", { className: "drafts", attrs: { "data-testid": "drafts" } });
    const extras = this.extrasFor(collectionId, recordId);
    const board = this.gridBoard;
    const { element: view, tabs } = recordPage(collection, target, {
      madeBar: this.madeBar,
      isMade: this.madeFrom.get(collectionId)?.has(recordId) === true,
      drafts: this.draftsArea && draftField ? { area: this.draftsArea, field: draftField } : null,
      rows: !board ? [] : this.gridsOnRecords(collectionId).map((grid) => ({ grid, draw: (look: RowLook) => board.rowView(grid, recordId, grid.rowsOnRecords?.label ?? grid.label, look) })),
      sections: extras.sections,
      toMake: (grids) => board?.toMakeView(grids, recordId) ?? h("span"),
    });
    this.tabs = tabs;
    const caption = extras.viewer && this.gridBoard ? this.gridBoard.modelView(extras.viewer.grids, recordId, extras.viewer.view) : null;
    const aside = [...(extras.viewer ? [h("div", { className: "model-view" }, caption, extras.viewer.host)] : []), ...extras.aside];
    const layout = [collection.given ? "sole" : "", extras.viewer || extras.large ? "wide" : "", extras.large ? "large" : ""].filter(Boolean).join(" ");
    return withPanel(view, aside, layout);
  }

  /** One item of a record's list alone, with the panels that show it beside it. */
  private itemView(collectionId: string, recordId: string, item: ItemPlace): HTMLElement {
    const field = this.workspace.collection(collectionId)?.schema.fields.find((candidate): candidate is ListField => candidate.kind === "list" && candidate.key === item.list);
    const items = asArray(this.workspace.record(collectionId, recordId)?.[item.list]).filter(isJsonObject);
    const index = items.findIndex((candidate) => idOf(candidate) === item.id);
    const found = items[index];
    if (!field || !found) return h("p", { className: "muted" }, GONE);
    const { aside, large } = this.extrasFor(collectionId, recordId, item);
    return withPanel(itemPage(field, this.targetOf(collectionId, recordId), [item.list, index], found), aside, large ? "wide large" : "");
  }

  /** The record being edited, on its own page. */
  private targetOf(collectionId: string, recordId: string): EditTarget {
    return {
      workspace: this.workspace,
      collectionId,
      recordId,
      redraw: () => this.drawMain(),
      files: this.files,
      sections: this.sections,
      onFileSet: (path, file) => void this.takeColours(collectionId, recordId, path, file),
      itemPanels: (path, item, pictured) => this.onItem(collectionId, path, (grid, board, label) => board.itemView(grid, recordId, idOf(item), label, pictured)),
      itemThumbs: (path, item) => this.onItem(collectionId, path, (grid, board) => board.thumbView(grid, recordId, idOf(item))),
      preview: {
        shown: (path) => this.previewedItem(collectionId, recordId, path),
        show: (path, item) => {
          this.previewed.set(path.join("."), idOf(item));
          this.onItem(collectionId, path, (grid, board) => grid.cellModels && board.showModel(grid, recordId, idOf(item)));
          this.tellPanels();
        },
      },
      pictureOf: (path, item) => this.pictures?.pictureOf(path.join("."), item, this.panelView(collectionId, recordId)) ?? Promise.resolve(null),
    };
  }

  /** The grids whose rows are this collection's records, where the local server makes their cells. */
  private gridsOnRecords(collectionId: string): FactoryGrid[] {
    if (!this.gridBoard) return [];
    return (this.workspace.content.grids ?? []).filter((grid) => !grid.putAway && grid.rowsOnRecords?.collection === collectionId);
  }

  /** What each grid whose columns are the items of a record's list has for one of them. */
  private onItem<T>(collectionId: string, path: Path, take: (grid: FactoryGrid, board: GridBoard, label: string) => T): T[] {
    const board = this.gridBoard;
    if (!board || path.length !== 1) return [];
    return this.gridsOnRecords(collectionId).flatMap((grid) => (grid.cellsOnItems?.list === path[0] ? [take(grid, board, grid.cellsOnItems.label)] : []));
  }

  /**
   * What the game draws for this record, beside it or in sections of its page, and the 3D view of the
   * models its grids made: those already shown when it is still the same record. For an item on a page of its own, only the panels that show it.
   */
  private extrasFor(collectionId: string, recordId: string, item?: ItemPlace): RecordExtras {
    const key = [collectionId, recordId, ...(item ? [item.list, item.id] : [])].join("/");
    if (this.extras?.key === key) return this.extras;
    this.stopExtras();
    this.previewed.clear();
    if (item) this.previewed.set(item.list, item.id);
    const panels = (this.workspace.content.panels ?? []).filter((candidate) => candidate.collection === collectionId && (!item || candidate.edits?.list === item.list));
    const stops: (() => void)[] = [];
    const aside = panels.filter((panel) => !panel.section).map((panel) => {
      const host = h("div", { className: "panel-host" });
      const view = this.panelView(collectionId, recordId);
      const chosen = panel.edits ? new ChosenList(this.targetOf(collectionId, recordId), panel.edits, view) : null;
      stops.push(panel.mount(host, chosen ? { ...view, chosen } : view), () => chosen?.dispose());
      return host;
    });
    const sections = panels.flatMap((panel) => (panel.section ? [this.panelSection(panel, panel.section, recordId, stops)] : []));
    const modelGrids = item ? [] : this.gridsOnRecords(collectionId).filter((grid) => grid.cellModels);
    const viewer = this.viewer && modelGrids.length > 0 ? this.modelViewer(modelGrids, this.panelView(collectionId, recordId), stops) : null;
    this.extras = { key, aside, large: panels.some((panel) => panel.large), sections, viewer, stops };
    return this.extras;
  }

  /** A panel under a title of its own on the page, drawn while it is shown and put away while it isn't. */
  private panelSection(panel: RecordPanel, title: string, recordId: string, stops: (() => void)[]): PageSection {
    const element = h("div", { className: "panel-host", attrs: { "data-panel-section": title } });
    let stop: (() => void) | null = null;
    const show = (shown: boolean) => {
      if (shown === (stop !== null)) return;
      if (stop) stop();
      stop = shown ? panel.mount(element, this.panelView(panel.collection, recordId)) : null;
    };
    stops.push(() => show(false));
    return { title, element, show };
  }

  private modelViewer(grids: readonly FactoryGrid[], record: PanelView, stops: (() => void)[]): RecordExtras["viewer"] {
    if (!this.viewer) return null;
    const host = h("div", { className: "model-view-host" });
    const view = this.viewer(host, record);
    stops.push(() => view.dispose());
    return { host, view, grids };
  }

  private stopExtras(): void {
    for (const stop of this.extras?.stops ?? []) stop();
    this.extras = null;
  }

  /** The item of a record's list that its panels show: the one the user turned to last, while it is there, or else the first. */
  private previewedItem(collectionId: string, recordId: string, list: Path): string | null {
    const ids = asArray(getAt(this.workspace.record(collectionId, recordId), list)).filter(isJsonObject).map(idOf);
    const turnedTo = this.previewed.get(list.join("."));
    return ids.find((id) => id === turnedTo) ?? ids[0] ?? null;
  }

  private panelView(collection: string, recordId: string): PanelView {
    return {
      collection,
      recordId,
      content: () => this.workspace.snapshot(),
      madeFileUrl: (collectionId, id) => (this.made && this.madeFrom.get(collectionId)?.has(id) ? `${this.made.fileUrl(collectionId, id)}?v=${this.madeVersions.get(`${collectionId}/${id}`) ?? 0}` : null),
      previewedItem: (list) => this.previewedItem(collection, recordId, list.split(".")),
      cellModelUrl: (gridId, row, column) => this.gridBoard?.modelUrl(gridId, row, column) ?? null,
      onChange: (listener) => {
        const stopEdits = this.workspace.onChange(listener);
        this.panelListeners.add(listener);
        return () => {
          stopEdits();
          this.panelListeners.delete(listener);
        };
      },
    };
  }
}

/** A page with its panels beside it, where it has any. */
function withPanel(page: HTMLElement, aside: readonly HTMLElement[], layout: string): HTMLElement {
  return aside.length > 0 ? h("div", { className: `with-panel ${layout}` }, page, h("aside", { className: "panel", attrs: { "data-testid": "panel" } }, ...aside)) : page;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
