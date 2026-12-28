import type { AfterSave } from "../afterSave.ts";
import type { ComparisonSort } from "../comparison.ts";
import type { Drafts } from "../drafts.ts";
import { takeColours } from "../followingColours.ts";
import type { GridCells } from "../grids.ts";
import type { ItemPictures } from "../itemPictures.ts";
import type { Jobs } from "../jobs.ts";
import { idOf, textOf } from "../json.ts";
import type { MadeFiles } from "../madeFiles.ts";
import { menuTree } from "../menu.ts";
import type { MenuRecords } from "../menu.ts";
import type { ModelViewMaker } from "../modelView.ts";
import { MemoryOpenSections } from "../openSections.ts";
import type { OpenSections } from "../openSections.ts";
import type { Path } from "../paths.ts";
import type { PictureColours } from "../pictureColours.ts";
import type { Place, PlaceKeeper } from "../places.ts";
import type { Comparison } from "../schema.ts";
import type { SourceFiles } from "../sourceFiles.ts";
import type { Workspace } from "../workspace.ts";
import { comparisonTable } from "./comparisonTable.ts";
import { h } from "./dom.ts";
import { drawInPlace } from "./drawInPlace.ts";
import { blankValue } from "./fieldEditors.ts";
import { GridBoard } from "./gridBoard.ts";
import { JobsBox } from "./jobsBox.ts";
import { MadeRecords } from "./madeRecords.ts";
import type { JobsHost, MakingPart } from "./making.ts";
import type { PageLink } from "./pageLinks.ts";
import { RecordDrafts } from "./recordDrafts.ts";
import { RecordGrids } from "./recordGrids.ts";
import { RecordPanels } from "./recordPanels.ts";
import { RecordViews } from "./recordViews.ts";
import { SaveBar } from "./saveBar.ts";
import type { EditorFrame } from "./saveBar.ts";
import { SideMenu } from "./sideMenu.ts";

export { placeFromHash, placeToHash } from "../places.ts";
export type { Place, PlaceKeeper } from "../places.ts";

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
 * file made from it and a panel beside it where the game gives them. It puts the page's parts together and says which
 * place is shown; what each part does is its own.
 */
export class EditorApp {
  private readonly workspace: Workspace;
  private readonly places: PlaceKeeper;
  private readonly files: SourceFiles | null;
  private readonly colours: PictureColours | null;
  /** Whether the page is shown over something else, and so has no menu. */
  private readonly isFramed: boolean;
  private readonly bar: SaveBar;
  private readonly problems = h("section", { className: "problems", attrs: { "data-testid": "problems" } });
  private readonly main = h("main", { className: "main" });
  private readonly menu: SideMenu;
  private readonly jobs: JobsBox;
  private readonly made: MadeRecords | null;
  private readonly gridBoard: GridBoard | null;
  /** The parts that show what the local server makes: each is told of the jobs that end. */
  private readonly makers: readonly MakingPart[];
  private readonly panels: RecordPanels;
  private readonly records: RecordViews;
  private sort: ComparisonSort | null = null;

  constructor(workspace: Workspace, places: PlaceKeeper, services: EditorServices = {}) {
    this.workspace = workspace;
    this.places = places;
    this.files = services.files ?? null;
    this.colours = services.colours ?? null;
    this.isFramed = Boolean(services.frame);
    const sections = services.sections ?? new MemoryOpenSections();
    this.bar = new SaveBar(workspace, {
      afterSave: services.afterSave ?? null,
      frame: services.frame ?? null,
      links: services.links ?? [],
      placeName: () => this.placeName(),
      discard: () => this.discard(),
      bringBack: () => {
        workspace.bringBack();
        this.drawMain();
      },
    });
    this.jobs = new JobsBox(services.jobs ?? null, workspace, (place) => this.go(place));
    const onServer: JobsHost = { jobs: () => this.jobs.now(), watch: (jobId) => this.jobs.watch(jobId), afterMake: () => this.readJobs() };
    this.made = services.made ? new MadeRecords(services.made, workspace, { ...onServer, madeChanged: () => this.madeChanged() }) : null;
    const drafts = services.drafts ? new RecordDrafts(services.drafts, workspace, { ...onServer, putInUse: (...kept) => this.putInUse(...kept) }) : null;
    this.gridBoard = services.grids
      ? new GridBoard(services.grids, {
        ...onServer,
        content: () => workspace.snapshot(),
        sections,
        openRecord: (collection, id) => this.go({ kind: "record", collection, id }),
        cellsChanged: () => this.panels.tell(),
        bringForward: (section) => this.records.bringForward(section),
      })
      : null;
    this.makers = [this.made, drafts, this.gridBoard].filter((part) => part !== null);
    const grids = new RecordGrids(workspace.content.grids ?? [], this.gridBoard);
    this.panels = new RecordPanels({ workspace, made: this.made, grids, viewer: services.viewer ?? null });
    this.records = new RecordViews({
      workspace,
      files: this.files,
      sections,
      pictures: services.pictures ?? null,
      made: this.made,
      drafts,
      grids,
      panels: this.panels,
      redraw: () => this.drawMain(),
      fileSet: (...set) => void this.followPicture(...set),
    });
    this.menu = new SideMenu({
      nodes: () => menuTree({ content: workspace.content, records: workspace.snapshot(), grids: this.gridBoard ? (workspace.content.grids ?? []) : [], isUnsaved: (collection, record) => workspace.isUnsaved(collection, record) }),
      here: () => this.place(),
      go: (place) => this.go(place),
      itemLabel: (records) => records.itemLabel ?? workspace.collection(records.collection)?.itemLabel ?? records.collection,
      add: (records, name) => this.add(records, name),
      sections,
    });
  }

  mount(root: HTMLElement): () => void {
    const sidebar = this.isFramed ? null : h("nav", { className: "sidebar" }, this.jobs.element, this.menu.element);
    root.replaceChildren(this.bar.element, h("div", { className: this.isFramed ? "body framed" : "body" }, sidebar, h("div", { className: "content" }, this.problems, this.main)));
    const stop = this.workspace.onChange(() => this.drawChrome());
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void this.save();
      }
      if (event.key === "Escape" && !(event.target instanceof HTMLInputElement) && this.workspace.unsavedCount() === 0) this.bar.leave();
    };
    root.ownerDocument.addEventListener("keydown", onKey);
    this.drawChrome();
    this.menu.reveal();
    this.drawMain();
    return () => {
      stop();
      root.ownerDocument.removeEventListener("keydown", onKey);
      this.panels.stop();
    };
  }

  /** Reads what every made file was made from, for each collection that has them: before mounting, so the first page drawn knows. */
  async readMadeFiles(): Promise<void> {
    await this.gridBoard?.readAll(this.workspace.content.grids ?? []);
    await this.made?.readAll();
    this.madeChanged();
  }

  /** Makes a record's file from what it gives now. */
  async make(collectionId: string, recordId: string): Promise<void> {
    await this.made?.make(collectionId, recordId);
  }

  /** Reads the server's jobs and lists them, and has each part of the page take in what was made by those that ended since the last look. */
  async readJobs(): Promise<void> {
    const ended = await this.jobs.read();
    if (!ended) return;
    for (const maker of this.makers) for (const job of ended) await maker.jobEnded(job);
    this.jobs.draw();
    this.drawMakers();
  }

  /** Shows another place, as after a click in the list or a change of the address. */
  go(place: Place): void {
    this.places.set(place);
    this.sort = null;
    this.bar.say("");
    for (const maker of this.makers) maker.forgetEnded();
    this.drawChrome();
    this.menu.reveal();
    this.drawMain();
  }

  save(): Promise<void> {
    return this.bar.save();
  }

  /** Goes back to what was last saved, and to the first page where the one shown was of something never saved. */
  discard(): void {
    this.bar.say("");
    this.workspace.discard();
    const [place, first] = [this.place(), this.firstPlace()];
    const isGone = place?.kind === "record" && !this.workspace.record(place.collection, place.id);
    if (isGone && first) this.go(first);
    else this.drawMain();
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

  /** What the record shown is called, over a page that has no menu to tell where it is. */
  private placeName(): string {
    const place = this.place();
    if (place?.kind !== "record") return this.workspace.content.title;
    return textOf(this.workspace.record(place.collection, place.id)?.[this.workspace.collection(place.collection)?.schema.titleKey ?? ""], place.id);
  }

  /** Adds a record to a line of the menu: where that lists only those with a value, such as weapons, the new one gets it at its plainest. */
  private add(records: MenuRecords, name: string): void {
    const { collection, only } = records;
    const id = idOf(this.workspace.add(collection, name));
    const field = only?.has ? this.workspace.collection(collection)?.schema.fields.find((candidate) => candidate.key === only.key) : undefined;
    if (field) this.workspace.edit(collection, id, [field.key], blankValue(field));
    this.go({ kind: "record", collection, id });
  }

  private async putInUse(collectionId: string, recordId: string, field: string, file: string): Promise<void> {
    this.workspace.edit(collectionId, recordId, [field], file);
    this.drawMain();
    await this.followPicture(collectionId, recordId, [field], file);
  }

  /** Has the colours that follow a picture be taken from the one just put in its field. */
  private async followPicture(collectionId: string, recordId: string, path: Path, file: string): Promise<void> {
    const failures = this.colours && this.files ? await takeColours(this.workspace, this.colours, this.files, { collectionId, recordId, path, file }) : null;
    if (!failures) return;
    if (failures.length > 0) this.bar.say(`The picture's colours couldn't be read: ${failures.at(-1)}`);
    this.drawMain();
  }

  private madeChanged(): void {
    this.drawChrome();
    this.panels.tell();
  }

  /** The bar, the menu and the problems: drawn again on every edit, since they hold no inputs being typed in. */
  private drawChrome(): void {
    this.bar.draw();
    this.menu.draw();
    this.drawProblems();
    this.drawMakers();
  }

  private drawMakers(): void {
    for (const maker of this.makers) maker.draw();
  }

  private drawProblems(): void {
    const problems = this.workspace.problems();
    this.problems.hidden = problems.length === 0;
    this.problems.replaceChildren(h("h2", {}, problems.length === 1 ? "1 problem" : `${problems.length} problems`), h("ul", {}, ...problems.map((problem) => h("li", {}, problem))));
  }

  /** The main area: drawn again only when inputs come or go, so typing never loses its place. */
  private drawMain(): void {
    drawInPlace(this.main, () => {
      const place = this.place();
      for (const maker of this.makers) maker.leave();
      this.records.leave();
      this.main.replaceChildren(this.viewOf(place));
      if (place?.kind !== "record") this.panels.stop();
    });
  }

  private viewOf(place: Place | null): HTMLElement {
    const comparison = place?.kind === "comparison" ? this.workspace.content.comparisons.find((candidate) => candidate.id === place.id) : undefined;
    if (comparison) return this.comparisonView(comparison);
    const grid = place?.kind === "grid" ? this.workspace.content.grids?.find((candidate) => candidate.id === place.id) : undefined;
    if (grid && this.gridBoard) return this.gridBoard.view(grid);
    if (place?.kind === "record") return place.item ? this.records.item(place.collection, place.id, place.item) : this.records.record(place.collection, place.id);
    return h("p", { className: "muted" }, "Nothing to edit.");
  }

  private comparisonView(comparison: Comparison): HTMLElement {
    const onSort = (sort: ComparisonSort) => {
      this.sort = sort;
      this.drawMain();
    };
    return h("div", { className: "view" }, h("h2", { className: "view-title" }, comparison.label), comparisonTable(this.workspace, comparison, this.sort, onSort, () => this.drawMain()));
  }
}
