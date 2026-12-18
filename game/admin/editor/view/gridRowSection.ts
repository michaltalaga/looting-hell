import type { GridItem } from "../grids.ts";
import { button, h } from "./dom.ts";
import { STATE_ORDER, STATE_WORDS, cellDetails, cellLine, cellsToMake } from "./gridTable.ts";
import type { CellShown, GridActions, GridShown } from "./gridTable.ts";

/** How many cells stand how, as short words, such as "4 ready" and "2 missing". */
export function countChips(cells: readonly CellShown[]): HTMLElement[] {
  return STATE_ORDER.map((state) => [state, cells.filter((cell) => cell.state === state).length] as const)
    .filter(([, count]) => count > 0)
    .map(([state, count]) => h("span", { className: `cell-count ${state}`, attrs: { "data-count": state } }, `${count} ${STATE_WORDS[state].toLowerCase()}`));
}

/**
 * A row's cells on its record's page, such as a warband's UI kit, below the title it folds under: one
 * Generate for all that are missing or out of date, why some can't be made yet, a tile per piece, and
 * the opened piece's steps.
 */
export function rowBody(label: string, shown: GridShown, act: GridActions): HTMLElement[] {
  return [h("div", { className: "grid-row-head" }, generateMissing(label, shown, act)), ...rowCells(shown, act)];
}

/** A row on its grid's page: its title, which opens its record, how many stand how, Generate, and its tiles. */
export function rowStrip(row: GridItem, shown: GridShown, act: GridActions, openRecord: () => void): HTMLElement {
  const title = button(row.label, openRecord, { className: "link grid-row-title", attrs: { title: "Opens its page" } });
  return h(
    "section",
    { className: "grid-row", attrs: { "data-grid-row": row.id, "aria-label": row.label } },
    h("div", { className: "grid-row-head" }, title, ...countChips(shown.cells), generateMissing(row.label, shown, act)),
    ...rowCells(shown, act, `${row.label} `),
  );
}

/** A line of a record's overview: what the row is, how its cells stand, and a click that opens them. */
export function overviewEntry(label: string, cells: readonly CellShown[], open: () => void): HTMLElement {
  return h("button", { className: "overview-entry", attrs: { type: "button", "data-overview": label }, on: { click: open } }, h("span", { className: "overview-label" }, label), ...countChips(cells));
}

/** What clicking a cell's picture does, and the words that say so. */
export interface CellOpening {
  readonly title: string;
  readonly run: () => void;
}

/** One item's cell, such as a fighter type's look: its picture, which shows it in 3D or opens its steps, its state, and Generate. */
export function itemCell(cell: CellShown, label: string, name: string, act: GridActions, open: CellOpening, isViewed: boolean): HTMLElement[] {
  const picture = cell.picture ? h("img", { attrs: { src: cell.picture, alt: "" } }) : h("span", { className: "cell-empty" }, "—");
  return [
    h("button", { className: `cell-picture${isViewed ? " viewed" : ""}`, attrs: { type: "button", "aria-label": `Open ${label} of ${name}`, title: open.title, "aria-pressed": String(isViewed) }, on: { click: open.run } }, picture),
    h("span", { className: "item-cell-label" }, label),
    h("span", { className: `cell-state ${cell.state}`, attrs: { "data-item-cell": `${cell.row}/${cell.column}`, "data-state": cell.state } }, STATE_WORDS[cell.state]),
    h("span", { className: "cell-line", attrs: { title: cellLine(cell) } }, cellLine(cell)),
    makeButton(cell, `Generate ${label} of ${name}`, act),
  ];
}

/** The words over a record's 3D view: the name and state of the cell it shows, or that none is made yet. */
export function modelCaption(name: string | null, cell: CellShown | null): HTMLElement[] {
  if (!cell || !name) return [h("span", { className: "muted" }, "Nothing made yet: generate one to see it here.")];
  return [h("span", { className: "model-name" }, name), h("span", { className: `cell-state ${cell.state}` }, STATE_WORDS[cell.state])];
}

/** The row's tiles; their buttons' names start with the row's, where several rows share the page. */
function rowCells(shown: GridShown, act: GridActions, rowName = ""): HTMLElement[] {
  const reasons = [...new Set(shown.cells.flatMap((cell) => (cell.cannot ? [cell.cannot] : [])))];
  return [
    ...reasons.map((reason) => h("p", { className: "grid-row-note" }, reason)),
    ...(shown.problem ? [h("p", { className: "grid-problem", attrs: { role: "alert" } }, shown.problem)] : []),
    h("div", { className: "grid-tiles" }, ...shown.cells.map((cell) => tile(cell, labelOf(shown.columns, cell.column), rowName, shown.opened?.cell, act))),
    ...(shown.opened ? [cellDetails(shown, shown.opened, act)] : []),
  ];
}

function generateMissing(label: string, shown: GridShown, act: GridActions): HTMLButtonElement {
  const toMake = cellsToMake(shown.cells);
  const make = button(`Generate (${toMake.length})`, () => act.makeMany(toMake), { className: "small primary", attrs: { "aria-label": `Generate what ${label} is missing`, title: "Makes the missing and out of date pieces, one after another" } });
  make.disabled = toMake.length === 0;
  return make;
}

/** A piece: its picture where it was made, its name and state, and a button that makes it, or makes it again. */
function tile(cell: CellShown, name: string, rowName: string, opened: CellShown | undefined, act: GridActions): HTMLElement {
  const isOpened = opened?.row === cell.row && opened.column === cell.column;
  const picture = cell.picture ? h("img", { attrs: { src: cell.picture, alt: "", loading: "lazy" } }) : h("span", { className: "cell-empty" }, "Not made yet");
  return h(
    "div",
    { className: `grid-tile ${cell.state}${isOpened ? " opened" : ""}`, attrs: { "data-cell": `${cell.row}/${cell.column}`, "data-state": cell.state } },
    h("button", { className: "cell-picture", attrs: { type: "button", "aria-label": `Open ${rowName}${name}`, title: "Shows the pictures of each step" }, on: { click: () => act.open(cell.row, cell.column) } }, picture),
    h("span", { className: "tile-name" }, name),
    h("span", { className: `cell-state ${cell.state}` }, STATE_WORDS[cell.state]),
    h("span", { className: "cell-line", attrs: { title: tileLine(cell) } }, tileLine(cell)),
    makeButton(cell, `Generate ${rowName}${name}`, act),
  );
}

/** Generate for a piece not made yet, Again for one made; neither while it is made or waits, nor when it can't be. */
function makeButton(cell: CellShown, ariaLabel: string, act: GridActions): HTMLButtonElement {
  const make = button(cell.state === "missing" || cell.state === "cannot" ? "Generate" : "Again", () => act.make(cell.row, cell.column), { className: "small", attrs: { "aria-label": ariaLabel } });
  make.disabled = cell.state === "cannot" || cell.making?.busy === true || cell.waiting;
  return make;
}

/** What the tile's tool says or that it waits; why it can't be made is said once, above the tiles. */
function tileLine(cell: CellShown): string {
  return cell.cannot ? "" : cellLine(cell);
}

function labelOf(items: readonly GridItem[], id: string): string {
  return items.find((item) => item.id === id)?.label ?? id;
}
