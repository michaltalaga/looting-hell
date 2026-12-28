import type { GridItem } from "../grids.ts";
import { button, h } from "./dom.ts";
import { STATE_ORDER, STATE_WORDS, cellDetails, cellLine, cellsToMake, isBusy, makeButton, noteInput } from "./gridTable.ts";
import type { CellShown, GridActions, GridShown } from "./gridTable.ts";

/** How many cells stand how, as short words, such as "4 ready" and "2 missing". */
export function countChips(cells: readonly CellShown[]): HTMLElement[] {
  return STATE_ORDER.map((state) => [state, cells.filter((cell) => cell.state === state).length] as const)
    .filter(([, count]) => count > 0)
    .map(([state, count]) => h("span", { className: `cell-count ${state}`, attrs: { "data-count": state } }, `${count} ${STATE_WORDS[state].toLowerCase()}`));
}

/**
 * A row's cells on its record's page, such as a warband's UI kit, below the title it folds under: one
 * Generate for all that are missing or out of date, where notes steer the cells a folded "Not right?"
 * that makes them all again with one, why some can't be made yet, a tile per piece, and the opened
 * piece's steps and versions.
 */
export function rowBody(label: string, row: string, shown: GridShown, act: GridActions): HTMLElement[] {
  return [generateMissing(label, shown, act), ...(shown.notes ? [remakeRow(label, row, shown, shown.notes, act)] : []), ...rowCells(shown, act)].filter((element) => element !== null);
}

/** A folded note for the whole row, and the button that makes every cell of it again with it. */
function remakeRow(label: string, row: string, shown: GridShown, notes: NonNullable<GridShown["notes"]>, act: GridActions): HTMLElement {
  const makeable = shown.cells.filter((cell) => cell.state !== "cannot");
  const remake = button(`Make all ${makeable.length} again`, () => act.remakeRow(row), { className: "small", attrs: { "aria-label": `Make all of ${label} again with the note` } });
  remake.disabled = makeable.length === 0 || makeable.some(isBusy);
  const fold = h(
    "details",
    { className: "row-not-right" },
    h("summary", {}, `Is all of ${label} not right?`),
    h("div", { className: "not-right" }, noteInput(act.noteOf(row), (text) => act.setNote(text, row), `What isn't right about all of ${label}`, notes.suchAs), remake, h("span", { className: "muted" }, "Every piece is drawn again with your note; the ones before are kept.")),
  );
  // Drawn again as its cells are made, it stays open while a note is typed in it.
  fold.open = act.noteOf(row) !== "";
  return fold;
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

/** An item's cell as its line in a list shows it: a small picture, and its state where it isn't ready. */
export function itemThumb(cell: CellShown): HTMLElement[] {
  const busy = isBusy(cell);
  const words = busy ? "Being made" : cell.state === "ready" ? null : STATE_WORDS[cell.state];
  return [cell.picture ? h("img", { attrs: { src: cell.picture, alt: "" } }) : h("span", { className: "thumb-none" }), ...(words ? [h("span", { className: `cell-state ${busy ? "missing" : cell.state}` }, words)] : [])];
}

/** What clicking a cell's picture does, and the words that say so. */
export interface CellOpening {
  readonly title: string;
  readonly run: () => void;
  /** Whether the page shows it now, as in 3D. */
  readonly isViewed: boolean;
}

/** One item's cell, such as a fighter type's look: its picture, where clicking it does something, its state, and Generate or "Not right?", which opens it in its row's section. */
export function itemCell(cell: CellShown, label: string, name: string, act: GridActions, open: CellOpening | null, notRight: () => void): HTMLElement[] {
  const picture = cell.picture ? h("img", { attrs: { src: cell.picture, alt: "" } }) : h("span", { className: "cell-empty" }, "—");
  return [
    open && h("button", { className: `cell-picture${open.isViewed ? " viewed" : ""}`, attrs: { type: "button", "aria-label": `Open ${label} of ${name}`, title: open.title, "aria-pressed": String(open.isViewed) }, on: { click: open.run } }, picture),
    h("span", { className: "item-cell-label" }, label),
    h("span", { className: `cell-state ${cell.state}`, attrs: { "data-item-cell": `${cell.row}/${cell.column}`, "data-state": cell.state } }, STATE_WORDS[cell.state]),
    h("span", { className: "cell-line", attrs: { title: cellLine(cell) } }, cellLine(cell)),
    makeButton(cell, `${label} of ${name}`, act, notRight),
  ].filter((element) => element !== null);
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

/** One Generate for all of a row that are missing or out of date; none where there are none. */
function generateMissing(label: string, shown: GridShown, act: GridActions): HTMLButtonElement | null {
  const toMake = cellsToMake(shown.cells);
  if (toMake.length === 0) return null;
  return button(`Generate (${toMake.length})`, () => act.makeMany(toMake), { className: "small primary", attrs: { "aria-label": `Generate what ${label} is missing`, title: "Makes the missing and out of date pieces, one after another" } });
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
    makeButton(cell, `${rowName}${name}`, act, () => act.open(cell.row, cell.column)),
  );
}

/** What the tile's tool says or that it waits; why it can't be made is said once, above the tiles. */
function tileLine(cell: CellShown): string {
  return cell.cannot ? "" : cellLine(cell);
}

function labelOf(items: readonly GridItem[], id: string): string {
  return items.find((item) => item.id === id)?.label ?? id;
}
