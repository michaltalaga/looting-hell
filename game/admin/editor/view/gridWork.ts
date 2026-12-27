import { CELL_TASK, TRIES, cellState, steerOf, steered } from "../grids.ts";
import type { CellVersion, FactoryGrid, GridCells, GridMadeFrom } from "../grids.ts";
import type { JobSummary } from "../jobs.ts";
import type { Json } from "../json.ts";
import type { MakeResult } from "../madeFiles.ts";
import { messageOf } from "../messageOf.ts";
import type { ContentSnapshot } from "../schema.ts";
import type { CellShown, GridShown, VersionShown } from "./gridTable.ts";
import { WorkNow } from "./making.ts";
import type { JobsHost } from "./making.ts";
import { tellOfJob } from "./tellOfJob.ts";

/** What the cells of grids need from the page around them. */
export interface GridWorkHost extends JobsHost {
  /** The content as edited now, unsaved edits included. */
  content(): ContentSnapshot;
  /** Called when a cell was made again, so views of the files made, such as a 3D panel, read them anew. */
  cellsChanged?(): void;
}

/** Which cell: its grid, row and column. */
export interface CellAt {
  readonly grid: string;
  readonly row: string;
  readonly column: string;
}

interface OpenedCell extends CellAt {
  readonly steps: readonly string[];
  readonly versions: readonly CellVersion[];
}

/** The grids' cells: what each was made from, those being made and waiting, the versions and notes of each, and the one opened. */
export class GridWork {
  private readonly cells: GridCells;
  private readonly host: GridWorkHost;
  private readonly changed: () => void;
  private readonly madeFrom = new Map<string, GridMadeFrom>();
  private readonly readProblems = new Map<string, string>();
  /** Cells being made, or made last, and cells waiting their turn, by `grid/row/column`. */
  private readonly making: WorkNow;
  private readonly waiting = new Set<string>();
  /** A number per cell that changes when it is made again, so its pictures are read anew. */
  private readonly versions = new Map<string, number>();
  private opened: OpenedCell | null = null;
  /** Notes typed on what isn't right, by `grid/row/column`, or `grid/row/` for a whole row. */
  private readonly notes = new Map<string, string>();

  /** `changed` is called whenever something of a cell is to be shown otherwise. */
  constructor(cells: GridCells, host: GridWorkHost, changed: () => void) {
    this.cells = cells;
    this.host = host;
    this.changed = changed;
    this.making = new WorkNow(CELL_TASK, host);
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
      this.readProblems.set(gridId, messageOf(error));
    }
  }

  /** The cell whose steps and versions are shown is this one from now on, or none. */
  async open(cell: CellAt | null): Promise<void> {
    this.opened = cell && { ...cell, steps: [], versions: [] };
    this.changed();
    await this.readOpened();
  }

  /** Closes the cell shown unless it is one of this grid's, or of this row of it. */
  keepOpenOnly(grid: string, row?: string): void {
    if (this.opened && (this.opened.grid !== grid || (row !== undefined && this.opened.row !== row))) this.opened = null;
  }

  /** What a grid's page shows, or only one row's cells. */
  shownOf(grid: FactoryGrid, onlyRow: string | null): GridShown {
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
      making: this.making.of(key),
      waiting: this.waiting.has(key),
    };
  }

  /** Where a made cell's model is read, or null while it isn't made. */
  modelUrl(gridId: string, row: string, column: string): string | null {
    if (this.madeFrom.get(gridId)?.[row]?.[column] === undefined) return null;
    return `${this.cells.modelUrl(gridId, row, column)}?v=${this.versions.get(cellKey(gridId, row, column)) ?? 0}`;
  }

  /**
   * Makes a cell from what it is made of now and puts it in use, showing its tool's lines as they come.
   * It keeps the note its version in use was made with, unless given another, as for a whole row.
   */
  async make(grid: FactoryGrid, row: string, column: string, note?: string): Promise<void> {
    const from = this.wantedFrom(grid, row, column, note);
    const key = cellKey(grid.id, row, column);
    if (from === null || this.making.of(key)?.busy) return;
    const ended = await this.runJob(key, (onLine, onJob) => this.cells.make(grid.id, row, column, from, onLine, onJob), "Made.");
    if (ended) await this.takeMade(grid.id, row, column);
    this.changed();
    await this.host.afterMake();
  }

  /** Makes more tries of a cell, with the note typed for it, kept as versions to pick from. */
  async tryMore(grid: FactoryGrid, row: string, column: string): Promise<void> {
    const from = this.wantedFrom(grid, row, column, this.noteOf(grid, row, column));
    const key = cellKey(grid.id, row, column);
    if (from === null || this.making.of(key)?.busy) return;
    await this.runJob(key, (onLine, onJob) => this.cells.tryMore(grid.id, row, column, from, TRIES, onLine, onJob), `Made ${TRIES} more: pick one.`);
    await this.readOpened();
    this.changed();
    await this.host.afterMake();
  }

  /** Puts a version of a cell in use, and shows it. */
  async use(grid: FactoryGrid, row: string, column: string, versionId: string): Promise<void> {
    const key = cellKey(grid.id, row, column);
    try {
      await this.cells.use(grid.id, row, column, versionId);
      this.making.tell(key, { busy: false, line: "Put in use." });
      await this.takeMade(grid.id, row, column);
    } catch (error) {
      this.making.tell(key, { busy: false, line: `Failed: ${messageOf(error)}` });
    }
    this.changed();
  }

  /** Makes cells one after another, each waiting its turn, so the tools aren't swamped; with a note, each is made with it. */
  async makeMany(grid: FactoryGrid, cells: readonly { readonly row: string; readonly column: string }[], note?: string): Promise<void> {
    for (const cell of cells) this.waiting.add(cellKey(grid.id, cell.row, cell.column));
    this.changed();
    try {
      for (const cell of cells) {
        this.waiting.delete(cellKey(grid.id, cell.row, cell.column));
        await this.make(grid, cell.row, cell.column, note);
      }
    } finally {
      for (const cell of cells) this.waiting.delete(cellKey(grid.id, cell.row, cell.column));
      this.changed();
    }
  }

  /** Makes every cell of a row that can be made again, with the note typed for the row. */
  async remakeRow(grid: FactoryGrid, row: string): Promise<void> {
    const cells = this.shownOf(grid, row).cells.filter((cell) => cell.state !== "cannot");
    await this.makeMany(grid, cells, this.noteOf(grid, row));
  }

  /** The note typed for a cell, or for a row; a cell with none typed shows the note its version in use was made with. */
  noteOf(grid: FactoryGrid, row: string, column?: string): string {
    const typed = this.notes.get(noteKey(grid.id, row, column));
    if (typed !== undefined || column === undefined) return typed ?? "";
    return steerOf(this.madeFrom.get(grid.id)?.[row]?.[column]).note;
  }

  setNote(grid: FactoryGrid, text: string, row: string, column?: string): void {
    this.notes.set(noteKey(grid.id, row, column), text);
  }

  /** Forgets how finished makes went, as when the page goes elsewhere. */
  forgetEnded(): void {
    this.making.forgetEnded();
  }

  /** Takes in the cell a job made, if one of its did. */
  async jobEnded(job: JobSummary): Promise<void> {
    const [row, column] = job.recordId.split("/");
    if (job.task !== CELL_TASK || job.state !== "done" || !row || !column) return;
    await this.takeMade(job.collection, row, column);
    this.changed();
  }

  /** What a cell is made from now, steered by the note given or the one its version in use was made with; null where it can't be made. */
  private wantedFrom(grid: FactoryGrid, row: string, column: string, note?: string): Json | null {
    const wanted = grid.cellFrom(this.host.content(), row, column);
    if (!wanted || "cannot" in wanted) return null;
    const inUse = steerOf(this.madeFrom.get(grid.id)?.[row]?.[column]);
    return steered(wanted.from, { note: note ?? inUse.note, variation: 0 });
  }

  /** Runs a job of a cell's, showing its lines as they come and how it ended; true if it made what it was asked. */
  private runJob(key: string, run: (onLine: (line: string) => void, onJob: (job: string) => void) => Promise<MakeResult>, done: string): Promise<boolean> {
    return tellOfJob((onLine) => run(onLine, (job) => this.host.watch(job)), done, (now) => {
      this.making.tell(key, now);
      this.changed();
    });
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
    this.changed();
  }
}

function cellKey(gridId: string, row: string, column: string): string {
  return `${gridId}/${row}/${column}`;
}

function noteKey(gridId: string, row: string, column = ""): string {
  return `${gridId}/${row}/${column}`;
}
