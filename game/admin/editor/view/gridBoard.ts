import type { CellState, FactoryGrid, GridCells } from "../grids.ts";
import type { JobSummary } from "../jobs.ts";
import type { ModelView } from "../modelView.ts";
import type { OpenSections } from "../openSections.ts";
import { h } from "./dom.ts";
import { countChips, itemCell, itemThumb, modelCaption, rowBody, rowStrip } from "./gridRowSection.ts";
import { filteredBy, gridPage, gridSummary } from "./gridTable.ts";
import type { CellShown, GridActions, GridFilter } from "./gridTable.ts";
import { GridWork } from "./gridWork.ts";
import type { CellAt, GridWorkHost } from "./gridWork.ts";
import type { MakingPart } from "./making.ts";
import type { RowLook } from "./recordPage.ts";
import { SteadyArea } from "./steadyArea.ts";

/** What the grid pages need from the page around them. */
export interface GridHost extends GridWorkHost {
  /** Which folding sections are open, as a row's section on its record's page. */
  readonly sections: OpenSections;
  /** Goes to a record's page, as from a row of a grid whose rows are records. */
  openRecord(collection: string, id: string): void;
  /** Brings a section of the page into sight where it is on a tab not shown now. */
  bringForward?(section: HTMLElement): void;
}

/**
 * Where grids are drawn on the page: a grid's own page, a row's section on its record's page, or one
 * cell in an item of the record.
 */
interface GridArea {
  readonly area: SteadyArea;
  readonly render: () => Rendered;
}

/** What an area shows, as words that change when it does, its elements, and what else follows when they are drawn. */
interface Rendered {
  readonly words: string;
  readonly nodes: readonly HTMLElement[];
  readonly after?: () => void;
}

/** The grid page or rows shown of the grids' cells, each drawn again only when what it shows changes, so a click on it isn't lost. */
export class GridBoard implements MakingPart {
  private readonly host: GridHost;
  private readonly work: GridWork;
  /** The cell whose model the record's 3D view shows, once one was picked, such as the fighter shown there. */
  private viewed: CellAt | null = null;
  /** Which cells each grid's page shows, by state, where one was chosen. */
  private readonly filters = new Map<string, CellState>();
  private areas: GridArea[] = [];

  constructor(cells: GridCells, host: GridHost) {
    this.host = host;
    this.work = new GridWork(cells, host, () => this.draw());
  }

  /** Reads what every grid's cells were made from; a grid whose cells can't be read says so on its page. */
  async readAll(grids: readonly FactoryGrid[]): Promise<void> {
    await this.work.readAll(grids);
  }

  /**
   * A grid's page, drawn again by `draw` as edits and jobs change it: a table, or for a grid whose rows
   * are records, a strip per row, since each row may have cells in columns of its own.
   */
  view(grid: FactoryGrid): HTMLElement {
    const area = h("div", { className: "grid-page" });
    this.work.keepOpenOnly(grid.id);
    const act = this.actions(grid);
    const onRecords = grid.rowsOnRecords;
    this.watchArea(area, () => {
      const shown = this.work.shownOf(grid, null);
      const filter = this.filterOf(grid);
      const words = JSON.stringify([shown, filter.state]);
      if (!onRecords) return { words, nodes: gridPage(grid, shown, act, filter) };
      const strips = filteredBy(shown, filter.state).rows.map((row) => rowStrip(row, filteredBy(this.work.shownOf(grid, row.id), filter.state), act, () => this.host.openRecord(onRecords.collection, row.id)));
      return { words, nodes: [gridSummary(shown, act, filter), ...strips] };
    });
    return h("div", { className: "view", attrs: { "data-grid": grid.id } }, h("h2", { className: "view-title" }, grid.label), area);
  }

  /** One row's cells for the page of the record the row stands for: folded under the title the grid gives them with how many stand how, or open, with that title only where asked. */
  rowView(grid: FactoryGrid, row: string, label: string, look: RowLook): HTMLElement {
    const attrs = { "data-grid-row": `${grid.id}/${row}`, "aria-label": label };
    const area = look === "folded" ? h("details", { className: "foldable grid-row", attrs }) : h("section", { className: "grid-row", attrs });
    if (area instanceof HTMLDetailsElement) this.keepOpen(area, `${grid.id}/row`);
    this.work.keepOpenOnly(grid.id, row);
    const act = this.actions(grid);
    this.watchArea(area, () => {
      const shown = this.work.shownOf(grid, row);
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
      const count = grids.flatMap((grid) => this.work.shownOf(grid, row).cells).filter((cell) => cell.state === "missing" || cell.state === "outdated").length;
      return { words: String(count), nodes: count > 0 ? [h("span", {}, `${count} to make`)] : [] };
    });
    return area;
  }

  /** What was made for one item of a record, small, for the item's line in a list, with its state where it isn't ready. */
  thumbView(grid: FactoryGrid, row: string, column: string): HTMLElement {
    const area = h("span", { className: "item-thumb" });
    this.watchArea(area, () => {
      const cell = this.work.shownOf(grid, row).cells.find((candidate) => candidate.column === column);
      return { words: JSON.stringify([cell?.picture, cell?.state, cell?.making?.busy, cell?.waiting]), nodes: cell ? itemThumb(cell) : [] };
    });
    return area;
  }

  /** The cell of one item of a record, such as a fighter type's look on its warband's page, with its picture where asked, its state and Generate. */
  itemView(grid: FactoryGrid, row: string, column: string, label: string, pictured: boolean): HTMLElement {
    const area = h("div", { className: "item-cell" });
    const act = this.actions(grid);
    this.watchArea(area, () => {
      const shown = this.work.shownOf(grid, row);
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

  /** Where a made cell's model is read, or null while it isn't made. */
  modelUrl(gridId: string, row: string, column: string): string | null {
    return this.work.modelUrl(gridId, row, column);
  }

  /** Shows a cell's model in its record's 3D view. */
  showModel(grid: FactoryGrid, row: string, column: string): void {
    this.viewed = { grid: grid.id, row, column };
    this.draw();
  }

  /** The cell a record's 3D view shows: the one picked, made or not yet, else the first one made. */
  private viewedCell(grids: readonly FactoryGrid[], row: string): (CellShown & { readonly grid: string }) | null {
    const cells = grids.filter((grid) => grid.cellModels).flatMap((grid) => this.work.shownOf(grid, row).cells.map((cell) => ({ ...cell, grid: grid.id })));
    const picked = this.viewed;
    return cells.find((cell) => picked !== null && cell.grid === picked.grid && cell.row === picked.row && cell.column === picked.column) ?? cells.find((cell) => cell.model !== null) ?? null;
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
    this.areas.push({ area: new SteadyArea(area), render });
    this.draw();
  }

  /** Opens a row's section on its record's page and brings it into view. */
  private reveal(gridId: string, row: string): void {
    const section = this.areas.map((place) => place.area.element).find((area) => area.getAttribute("data-grid-row") === `${gridId}/${row}`);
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
    this.work.forgetEnded();
  }

  draw(): void {
    for (const { area, render } of this.areas) {
      const { words, nodes, after } = render();
      if (area.draw(words, () => nodes)) after?.();
    }
  }

  /** Opens a cell to see the pictures of its steps and its versions, and its model in 3D where it is one. */
  private async open(grid: FactoryGrid, row: string, column: string, reveal = false): Promise<void> {
    const cell = { grid: grid.id, row, column };
    if (grid.cellModels) this.viewed = cell;
    const read = this.work.open(cell);
    if (reveal) this.reveal(grid.id, row);
    await read;
  }

  async jobEnded(job: JobSummary): Promise<void> {
    await this.work.jobEnded(job);
  }

  private actions(grid: FactoryGrid): GridActions {
    const { work } = this;
    return {
      make: (row, column) => void work.make(grid, row, column),
      makeMany: (cells) => void work.makeMany(grid, cells),
      open: (row, column) => void this.open(grid, row, column),
      close: () => void work.open(null),
      tryMore: (row, column) => void work.tryMore(grid, row, column),
      use: (row, column, versionId) => void work.use(grid, row, column, versionId),
      noteOf: (row, column) => work.noteOf(grid, row, column),
      setNote: (text, row, column) => work.setNote(grid, text, row, column),
      remakeRow: (row) => void work.remakeRow(grid, row),
    };
  }
}
