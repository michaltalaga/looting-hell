import { CELL_TASK, TRIES, cellState, steerOf, steered } from "../grids.ts";
import type { CellState, CellVersion, FactoryGrid, GridCells, GridMadeFrom } from "../grids.ts";
import type { JobSummary } from "../jobs.ts";
import type { Json } from "../json.ts";
import type { MakeResult } from "../madeFiles.ts";
import type { ModelView } from "../modelView.ts";
import type { OpenSections } from "../openSections.ts";
import type { ContentSnapshot } from "../schema.ts";
import { h } from "./dom.ts";
import type { MakingNow } from "./madeFileBar.ts";
import { countChips, itemCell, itemThumb, modelCaption, rowBody, rowStrip } from "./gridRowSection.ts";
import { filteredBy, gridPage, gridSummary } from "./gridTable.ts";
import type { CellShown, GridActions, GridFilter, GridShown, VersionShown } from "./gridTable.ts";
import type { RowLook } from "./recordPage.ts";

/** What the grid pages need from the page around them. */
export interface GridHost {
  /** The content as edited now, unsaved edits included. */
  content(): ContentSnapshot;
  /** The server's jobs as last read, so a cell made by a job this page didn't start shows as being made. */
  jobs(): readonly JobSummary[];
  /** Lists a job this page started. */
  watch(jobId: string): void;
  /** Called when a cell's make ends, so the page reads the server's jobs again. */
  afterMake(): Promise<void>;
  /** Which folding sections are open, as a row's section on its record's page. */
  readonly sections: OpenSections;
  /** Goes to a record's page, as from a row of a grid whose rows are records. */
  openRecord(collection: string, id: string): void;
  /** Brings a section of the page into sight where it is on a tab not shown now. */
  bringForward?(section: HTMLElement): void;
  /** Called when a cell was made again, so views of the files made, such as a 3D panel, read them anew. */
  cellsChanged?(): void;
}

/**
 * Where grids are drawn on the page: a grid's own page, a row's section on its record's page, or one
 * cell in an item of the record. Each is drawn again only when
 * what it shows changes, so a click on it isn't lost.
 */
interface GridArea {
  readonly area: HTMLElement;
  readonly render: () => Rendered;
  shown: string;
}

/** What an area shows, as words that change when it does, its elements, and what else follows when they are drawn. */
interface Rendered {
  readonly words: string;
  readonly nodes: readonly HTMLElement[];
  readonly after?: () => void;
}

/** A cell picked out on the page, such as the fighter shown in 3D. */
interface PickedCell {
  readonly grid: string;
  readonly row: string;
  readonly column: string;
}

interface OpenedCell {
  readonly grid: string;
  readonly row: string;
  readonly column: string;
  readonly steps: readonly string[];
  readonly versions: readonly CellVersion[];
}

/**
 * The grids' cells on this page: what each was made from, those being made, and the grid page or rows
 * shown, each drawn again only when what it shows changes, so a click on it isn't lost.
 */
export class GridBoard {
  private readonly cells: GridCells;
  private readonly host: GridHost;
  private readonly madeFrom = new Map<string, GridMadeFrom>();
  private readonly readProblems = new Map<string, string>();
  /** Cells being made from this page, or made last, and cells waiting their turn, by `grid/row/column`. */
  private readonly making = new Map<string, MakingNow>();
  private readonly waiting = new Set<string>();
  /** A number per cell that changes when it is made again, so its pictures are read anew. */
  private readonly versions = new Map<string, number>();
  private opened: OpenedCell | null = null;
  /** The cell whose model the record's 3D view shows, once one was picked. */
  private viewed: PickedCell | null = null;
  /** Which cells each grid's page shows, by state, where one was chosen. */
  private readonly filters = new Map<string, CellState>();
  /** Notes typed on what isn't right, by `grid/row/column`, or `grid/row/` for a whole row. */
  private readonly notes = new Map<string, string>();
  private areas: GridArea[] = [];

  constructor(cells: GridCells, host: GridHost) {
    this.cells = cells;
    this.host = host;
  }

  /** Reads what every grid's cells were made from; a grid whose cells can't be read says so on its page. */
  async readAll(grids: readonly FactoryGrid[]): Promise<void> {
    for (const grid of grids) await this.read(grid.id);
  }

  private async read(gridId: string): Promise<void> {
    try {
      this.madeFrom.set(gridId, await this.cells.madeFrom(gridId));
      this.readProblems.delete(gridId);
    } catch (error) {
      this.readProblems.set(gridId, error instanceof Error ? error.message : String(error));
    }
  }

  /**
   * A grid's page, drawn again by `draw` as edits and jobs change it: a table, or for a grid whose rows
   * are records, a strip per row, since each row may have cells in columns of its own.
   */
  view(grid: FactoryGrid): HTMLElement {
    const area = h("div", { className: "grid-page" });
    if (this.opened?.grid !== grid.id) this.opened = null;
    const act = this.actions(grid);
    const onRecords = grid.rowsOnRecords;
    this.watchArea(area, () => {
      const shown = this.shownOf(grid, null);
      const filter = this.filterOf(grid);
      const words = JSON.stringify([shown, filter.state]);
      if (!onRecords) return { words, nodes: gridPage(grid, shown, act, filter) };
      const strips = filteredBy(shown, filter.state).rows.map((row) => rowStrip(row, filteredBy(this.shownOf(grid, row.id), filter.state), act, () => this.host.openRecord(onRecords.collection, row.id)));
      return { words, nodes: [gridSummary(shown, act, filter), ...strips] };
    });
    return h("div", { className: "view", attrs: { "data-grid": grid.id } }, h("h2", { className: "view-title" }, grid.label), area);
  }

  /** One row's cells for the page of the record the row stands for: folded under the title the grid gives them with how many stand how, or open, with that title only where asked. */
  rowView(grid: FactoryGrid, row: string, label: string, look: RowLook): HTMLElement {
    const attrs = { "data-grid-row": `${grid.id}/${row}`, "aria-label": label };
    const area = look === "folded" ? h("details", { className: "foldable grid-row", attrs }) : h("section", { className: "grid-row", attrs });
    if (area instanceof HTMLDetailsElement) this.keepOpen(area, `${grid.id}/row`);
    if (this.opened && (this.opened.grid !== grid.id || this.opened.row !== row)) this.opened = null;
    const act = this.actions(grid);
    this.watchArea(area, () => {
      const shown = this.shownOf(grid, row);
      const title = look === "bare" ? null : h("span", { className: "list-title" }, label);
      const head = look === "folded" ? h("summary", {}, title, ...countChips(shown.cells)) : h("div", { className: "grid-row-head" }, title, ...countChips(shown.cells));
      return { words: JSON.stringify(shown), nodes: [head, ...rowBody(label, row, shown, act)] };
    });
    return area;
  }

  private keepOpen(section: HTMLDetailsElement, key: string): void {
    section.open = this.host.sections.isOpen(key, false);
    section.addEventListener("toggle", () => this.host.sections.setOpen(key, section.open));
  }

  /** How many cells of a record's rows are missing or out of date, in a word or two; nothing where all are made. */
  toMakeView(grids: readonly FactoryGrid[], row: string): HTMLElement {
    const area = h("span", { className: "to-make" });
    this.watchArea(area, () => {
      const count = grids.flatMap((grid) => this.shownOf(grid, row).cells).filter((cell) => cell.state === "missing" || cell.state === "outdated").length;
      return { words: String(count), nodes: count > 0 ? [h("span", {}, `${count} to make`)] : [] };
    });
    return area;
  }

  /** What was made for one item of a record, small, for the item's line in a list, with its state where it isn't ready. */
  thumbView(grid: FactoryGrid, row: string, column: string): HTMLElement {
    const area = h("span", { className: "item-thumb" });
    this.watchArea(area, () => {
      const cell = this.shownOf(grid, row).cells.find((candidate) => candidate.column === column);
      return { words: JSON.stringify([cell?.picture, cell?.state, cell?.making?.busy, cell?.waiting]), nodes: cell ? itemThumb(cell) : [] };
    });
    return area;
  }

  /** The cell of one item of a record, such as a fighter type's look on its warband's page, with its picture where asked, its state and Generate. */
  itemView(grid: FactoryGrid, row: string, column: string, label: string, pictured: boolean): HTMLElement {
    const area = h("div", { className: "item-cell" });
    const act = this.actions(grid);
    this.watchArea(area, () => {
      const shown = this.shownOf(grid, row);
      const cell = shown.cells.find((candidate) => candidate.column === column);
      const name = shown.columns.find((item) => item.id === column)?.label ?? column;
      const viewed = this.viewedCell([grid], row);
      const isViewed = viewed?.column === column;
      const inRow = () => void this.open(grid, row, column, true);
      const showing = grid.cellModels ? { title: "Shows it in 3D", run: () => this.showModel(grid, row, column) } : { title: "Shows the pictures of each step", run: inRow };
      return { words: JSON.stringify([cell ?? null, isViewed]), nodes: cell ? itemCell(cell, label, name, act, pictured ? { ...showing, isViewed } : null, inRow) : [] };
    });
    return area;
  }

  /**
   * The words over a record's 3D view of the models its grids made, such as its fighters: the one last
   * picked, else the first made, which the view shows as they change, and nothing for one not made yet.
   */
  modelView(grids: readonly FactoryGrid[], row: string, view: ModelView): HTMLElement {
    const area = h("div", { className: "model-caption", attrs: { "data-testid": "model-caption" } });
    this.watchArea(area, () => {
      const cell = this.viewedCell(grids, row);
      const grid = grids.find((candidate) => candidate.id === cell?.grid);
      const name = cell && grid ? (grid.columns(this.host.content()).find((item) => item.id === cell.column)?.label ?? cell.column) : null;
      const shown = cell?.model && name ? { url: cell.model, label: name, cell: { grid: cell.grid, row: cell.row, column: cell.column } } : null;
      return { words: JSON.stringify([shown, cell?.state]), nodes: modelCaption(name, cell ?? null), after: () => view.show(shown) };
    });
    return area;
  }

  /** Shows a cell's model in its record's 3D view. */
  showModel(grid: FactoryGrid, row: string, column: string): void {
    this.viewed = { grid: grid.id, row, column };
    this.draw();
  }

  /** The cell a record's 3D view shows: the one picked, made or not yet, else the first one made. */
  private viewedCell(grids: readonly FactoryGrid[], row: string): (CellShown & { readonly grid: string }) | null {
    const cells = grids.filter((grid) => grid.cellModels).flatMap((grid) => this.shownOf(grid, row).cells.map((cell) => ({ ...cell, grid: grid.id })));
    const picked = this.viewed;
    return cells.find((cell) => picked !== null && cell.grid === picked.grid && cell.row === picked.row && cell.column === picked.column) ?? cells.find((cell) => cell.model !== null) ?? null;
  }

  /** Where a made cell's model is read, or null while it isn't made. */
  modelUrl(gridId: string, row: string, column: string): string | null {
    if (this.madeFrom.get(gridId)?.[row]?.[column] === undefined) return null;
    return `${this.cells.modelUrl(gridId, row, column)}?v=${this.versions.get(cellKey(gridId, row, column)) ?? 0}`;
  }

  private filterOf(grid: FactoryGrid): GridFilter {
    return {
      state: this.filters.get(grid.id) ?? null,
      choose: (state) => {
        if (state === null) this.filters.delete(grid.id);
        else this.filters.set(grid.id, state);
        this.draw();
      },
    };
  }

  private watchArea(area: HTMLElement, render: () => Rendered): void {
    this.areas.push({ area, render, shown: "" });
    this.draw();
  }

  /** Opens a row's section on its record's page and brings it into view. */
  private reveal(gridId: string, row: string): void {
    const section = this.areas.map((place) => place.area).find((area) => area.getAttribute("data-grid-row") === `${gridId}/${row}`);
    if (!section) return;
    this.host.bringForward?.(section);
    if (section instanceof HTMLDetailsElement) section.open = true;
    section.scrollIntoView?.({ block: "start", behavior: "smooth" });
  }

  /** The page shows something else now. */
  leave(): void {
    this.areas = [];
  }

  /** Forgets how finished makes went, as when the page goes elsewhere. */
  forgetEnded(): void {
    for (const [key, making] of this.making) if (!making.busy) this.making.delete(key);
  }

  draw(): void {
    for (const place of this.areas) {
      const { words, nodes, after } = place.render();
      if (words === place.shown) continue;
      place.shown = words;
      place.area.replaceChildren(...nodes);
      after?.();
    }
  }

  /**
   * Makes a cell from what it is made of now and puts it in use, showing its tool's lines as they come.
   * It keeps the note its version in use was made with, unless given another, as for a whole row.
   */
  async make(grid: FactoryGrid, row: string, column: string, note?: string): Promise<void> {
    const from = this.wantedFrom(grid, row, column, note);
    const key = cellKey(grid.id, row, column);
    if (from === null || this.makingNow(key)?.busy) return;
    const ended = await this.runJob(key, (onLine, onJob) => this.cells.make(grid.id, row, column, from, onLine, onJob), "Made.");
    if (ended) await this.takeMade(grid.id, row, column);
    this.draw();
    await this.host.afterMake();
  }

  /** Makes more tries of a cell, with the note typed for it, kept as versions to pick from. */
  async tryMore(grid: FactoryGrid, row: string, column: string): Promise<void> {
    const from = this.wantedFrom(grid, row, column, this.noteOf(grid, row, column));
    const key = cellKey(grid.id, row, column);
    if (from === null || this.makingNow(key)?.busy) return;
    await this.runJob(key, (onLine, onJob) => this.cells.tryMore(grid.id, row, column, from, TRIES, onLine, onJob), `Made ${TRIES} more: pick one.`);
    await this.readOpened();
    this.draw();
    await this.host.afterMake();
  }

  /** Puts a version of a cell in use, and shows it. */
  async use(grid: FactoryGrid, row: string, column: string, versionId: string): Promise<void> {
    const key = cellKey(grid.id, row, column);
    try {
      await this.cells.use(grid.id, row, column, versionId);
      this.making.set(key, { busy: false, line: "Put in use." });
      await this.takeMade(grid.id, row, column);
    } catch (error) {
      this.making.set(key, { busy: false, line: `Failed: ${error instanceof Error ? error.message : String(error)}` });
    }
    this.draw();
  }

  /** What a cell is made from now, steered by the note given or the one its version in use was made with; null where it can't be made. */
  private wantedFrom(grid: FactoryGrid, row: string, column: string, note?: string): Json | null {
    const wanted = grid.cellFrom(this.host.content(), row, column);
    if (!wanted || "cannot" in wanted) return null;
    const inUse = steerOf(this.madeFrom.get(grid.id)?.[row]?.[column]);
    return steered(wanted.from, { note: note ?? inUse.note, variation: 0 });
  }

  /** Runs a job of a cell's, showing its lines as they come and how it ended; true if it made what it was asked. */
  private async runJob(key: string, run: (onLine: (line: string) => void, onJob: (job: string) => void) => Promise<MakeResult>, done: string): Promise<boolean> {
    this.making.set(key, { busy: true, line: "Starting…" });
    this.draw();
    const result = await run((line) => {
      this.making.set(key, { busy: true, line });
      this.draw();
    }, (job) => this.host.watch(job));
    this.making.set(key, { busy: false, line: "made" in result ? done : `Failed: ${result.failed}` });
    return "made" in result;
  }

  /** Makes cells one after another, each waiting its turn, so the tools aren't swamped; with a note, each is made with it. */
  async makeMany(grid: FactoryGrid, cells: readonly { readonly row: string; readonly column: string }[], note?: string): Promise<void> {
    for (const cell of cells) this.waiting.add(cellKey(grid.id, cell.row, cell.column));
    this.draw();
    for (const cell of cells) {
      this.waiting.delete(cellKey(grid.id, cell.row, cell.column));
      await this.make(grid, cell.row, cell.column, note);
    }
  }

  /** Makes every cell of a row that can be made again, with the note typed for the row. */
  async remakeRow(grid: FactoryGrid, row: string): Promise<void> {
    const cells = this.shownOf(grid, row).cells.filter((cell) => cell.state !== "cannot");
    await this.makeMany(grid, cells, this.noteOf(grid, row));
  }

  /** The note typed for a cell, or for a row; a cell with none typed shows the note its version in use was made with. */
  private noteOf(grid: FactoryGrid, row: string, column?: string): string {
    const typed = this.notes.get(noteKey(grid.id, row, column));
    if (typed !== undefined || column === undefined) return typed ?? "";
    return steerOf(this.madeFrom.get(grid.id)?.[row]?.[column]).note;
  }

  /** Opens a cell to see the pictures of its steps and its versions, and its model in 3D where it is one. */
  async open(grid: FactoryGrid, row: string, column: string, reveal = false): Promise<void> {
    this.opened = { grid: grid.id, row, column, steps: [], versions: [] };
    if (grid.cellModels) this.viewed = { grid: grid.id, row, column };
    this.draw();
    if (reveal) this.reveal(grid.id, row);
    await this.readOpened();
  }

  close(): void {
    this.opened = null;
    this.draw();
  }

  /** Takes in a cell whose job ended since the page last looked, as one started before the page was opened. */
  async jobEnded(job: JobSummary): Promise<void> {
    const [row, column] = job.recordId.split("/");
    if (job.task !== CELL_TASK || !row || !column) return;
    await this.takeMade(job.collection, row, column);
    this.draw();
  }

  private async takeMade(gridId: string, row: string, column: string): Promise<void> {
    const key = cellKey(gridId, row, column);
    this.versions.set(key, (this.versions.get(key) ?? 0) + 1);
    await this.read(gridId);
    this.host.cellsChanged?.();
    const opened = this.opened;
    if (opened && cellKey(opened.grid, opened.row, opened.column) === key) await this.readOpened();
  }

  /** Reads the opened cell's step pictures and versions. */
  private async readOpened(): Promise<void> {
    const opened = this.opened;
    if (!opened) return;
    const [steps, versions] = await Promise.all([this.cells.stepUrls(opened.grid, opened.row, opened.column), this.cells.versions(opened.grid, opened.row, opened.column)]);
    if (this.opened !== opened) return;
    this.opened = { ...opened, steps, versions };
    this.draw();
  }

  /** A cell being made: from this page, or by a job this page didn't start. */
  private makingNow(key: string): MakingNow | null {
    const job = this.host.jobs().find((candidate) => candidate.task === CELL_TASK && candidate.state === "running" && `${candidate.collection}/${candidate.recordId}` === key);
    return this.making.get(key) ?? (job ? { busy: true, line: job.lines.at(-1) ?? "Starting…" } : null);
  }

  /** What a grid's page shows, or only one row's cells. */
  private shownOf(grid: FactoryGrid, onlyRow: string | null): GridShown {
    const content = this.host.content();
    const rows = grid.rows(content).filter((row) => onlyRow === null || row.id === onlyRow);
    const columns = grid.columns(content);
    const cells = rows.flatMap((row) => columns.flatMap((column) => this.cellShown(grid, content, row.id, column.id) ?? []));
    const opened = this.opened?.grid === grid.id && (onlyRow === null || this.opened.row === onlyRow) ? this.opened : null;
    const openedCell = opened ? cells.find((cell) => cell.row === opened.row && cell.column === opened.column) : undefined;
    const version = opened ? this.versions.get(cellKey(grid.id, opened.row, opened.column)) ?? 0 : 0;
    return {
      rows,
      columns,
      cells,
      opened: opened && openedCell ? { cell: openedCell, steps: opened.steps.map((url) => `${url}?v=${version}`), versions: opened.versions.map((shown) => this.versionShown(grid, opened, shown)) } : null,
      problem: this.readProblems.get(grid.id) ?? null,
      notes: grid.notes === true,
    };
  }

  private versionShown(grid: FactoryGrid, cell: OpenedCell, version: CellVersion): VersionShown {
    return { ...version, picture: this.cells.versionPreviewUrl(grid.id, cell.row, cell.column, version.id) };
  }

  /** A cell as shown, or null where the grid has none. */
  private cellShown(grid: FactoryGrid, content: ContentSnapshot, row: string, column: string): CellShown | null {
    const wanted = grid.cellFrom(content, row, column);
    if (!wanted) return null;
    const made = this.madeFrom.get(grid.id)?.[row]?.[column];
    const key = cellKey(grid.id, row, column);
    return {
      row,
      column,
      state: cellState(wanted, made),
      cannot: "cannot" in wanted ? wanted.cannot : null,
      picture: made === undefined ? null : `${this.cells.previewUrl(grid.id, row, column)}?v=${this.versions.get(key) ?? 0}`,
      model: made === undefined || !grid.cellModels ? null : this.modelUrl(grid.id, row, column),
      making: this.makingNow(key),
      waiting: this.waiting.has(key),
    };
  }

  private actions(grid: FactoryGrid): GridActions {
    return {
      make: (row, column) => void this.make(grid, row, column),
      makeMany: (cells) => void this.makeMany(grid, cells),
      open: (row, column) => void this.open(grid, row, column),
      close: () => this.close(),
      tryMore: (row, column) => void this.tryMore(grid, row, column),
      use: (row, column, versionId) => void this.use(grid, row, column, versionId),
      noteOf: (row, column) => this.noteOf(grid, row, column),
      setNote: (text, row, column) => void this.notes.set(noteKey(grid.id, row, column), text),
      remakeRow: (row) => void this.remakeRow(grid, row),
    };
  }
}

function cellKey(gridId: string, row: string, column: string): string {
  return `${gridId}/${row}/${column}`;
}

function noteKey(gridId: string, row: string, column = ""): string {
  return `${gridId}/${row}/${column}`;
}
