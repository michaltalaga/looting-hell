import { TRIES } from "../grids.ts";
import type { CellState, CellVersion, FactoryGrid, GridItem } from "../grids.ts";
import { button, h } from "./dom.ts";
import type { MakingNow } from "./madeFileBar.ts";

/** One cell as the grid page shows it: how it stands, its preview where it was made, and what its tool says. */
export interface CellShown {
  readonly row: string;
  readonly column: string;
  readonly state: CellState;
  /** Why it can't be made yet, when it can't. */
  readonly cannot: string | null;
  /** Where its preview picture is read, once it was made. */
  readonly picture: string | null;
  /** Where its 3D model is read, once it was made, for a grid whose cells are models. */
  readonly model: string | null;
  readonly making: MakingNow | null;
  /** Waiting its turn among cells asked for together. */
  readonly waiting: boolean;
}

/** A version of the opened cell, as shown: where its picture is read. */
export interface VersionShown extends CellVersion {
  readonly picture: string;
}

/** The cell opened to see how it was made: the pictures of its steps, and its versions to pick from. */
export interface OpenedShown {
  readonly cell: CellShown;
  readonly steps: readonly string[];
  readonly versions: readonly VersionShown[];
}

/** Everything the grid page shows: rows, columns, every cell row by row (where the grid has one), and the cell opened to see its steps. */
export interface GridShown {
  readonly rows: readonly GridItem[];
  readonly columns: readonly GridItem[];
  readonly cells: readonly CellShown[];
  readonly opened: OpenedShown | null;
  /** Why what the cells were made from couldn't be read, if it couldn't. */
  readonly problem: string | null;
  /** Where a note steers how its cells are made, so that tries and a row made again take one. */
  readonly notes: FactoryGrid["notes"];
}

/** What the grid page's buttons do. */
export interface GridActions {
  make(row: string, column: string): void;
  makeMany(cells: readonly CellShown[]): void;
  open(row: string, column: string): void;
  close(): void;
  /** Makes more tries of a cell, with the note given it, to pick from. */
  tryMore(row: string, column: string): void;
  /** Puts a version of a cell in use. */
  use(row: string, column: string, versionId: string): void;
  /** The note typed for a cell, or with no column for its whole row, and typing one; typing doesn't draw the page again. */
  noteOf(row: string, column?: string): string;
  setNote(text: string, row: string, column?: string): void;
  /** Makes every cell of a row again with the note typed for the row. */
  remakeRow(row: string): void;
}

/** What each state is called on the page. */
export const STATE_WORDS: Readonly<Record<CellState, string>> = { missing: "Missing", ready: "Ready", outdated: "Out of date", cannot: "Can't yet" };
export const STATE_ORDER: readonly CellState[] = ["ready", "missing", "outdated", "cannot"];

/** The cells a bulk Generate makes: those missing or out of date, not already being made or waiting. */
export function cellsToMake(cells: readonly CellShown[]): CellShown[] {
  return cells.filter((cell) => (cell.state === "missing" || cell.state === "outdated") && cell.making?.busy !== true && !cell.waiting);
}

/** A grid's page: how many cells stand how, the table of the cells chosen with Generate for each, a row, a column or all, and the opened cell's steps. */
export function gridPage(grid: FactoryGrid, shown: GridShown, act: GridActions, filter: GridFilter): HTMLElement[] {
  return [gridSummary(shown, act, filter), h("div", { className: "grid-scroll" }, gridTable(grid, filteredBy(shown, filter.state), act)), ...(shown.opened ? [cellDetails(shown, shown.opened, act)] : [])];
}

/** Which cells a grid's page shows: those in one state, or all of them. */
export interface GridFilter {
  readonly state: CellState | null;
  choose(state: CellState | null): void;
}

/**
 * The button that makes all cells missing or out of date, and how many cells stand how: plain counts,
 * or, where the page can be filtered, buttons that show only the cells in one state, or all again.
 */
export function gridSummary(shown: GridShown, act: GridActions, filter?: GridFilter): HTMLElement {
  const counts = STATE_ORDER.map((state) => [state, shown.cells.filter((cell) => cell.state === state).length] as const).filter(([, count]) => count > 0);
  return h(
    "div",
    { className: "grid-summary" },
    bulkButton("Generate all", cellsToMake(shown.cells), act, "Generate every missing or out of date cell"),
    ...(filter ? filterButtons(shown.cells.length, counts, filter) : counts.map(([state, count]) => h("span", { className: `cell-count ${state}`, attrs: { "data-count": state } }, `${count} ${STATE_WORDS[state].toLowerCase()}`))),
    shown.problem && h("span", { className: "grid-problem", attrs: { role: "alert" } }, shown.problem),
  );
}

function filterButtons(all: number, counts: readonly (readonly [CellState, number])[], filter: GridFilter): HTMLElement[] {
  const choice = (state: CellState | null, words: string, count: number) => {
    const pressed = filter.state === state;
    return button(`${words} ${count}`, () => filter.choose(pressed ? null : state), { className: `filter${state ? ` ${state}` : ""}`, attrs: { "aria-pressed": String(pressed), "data-filter": state ?? "all" } });
  };
  return [h("div", { className: "grid-filters", attrs: { role: "group", "aria-label": "Show" } }, choice(null, "All", all), ...counts.map(([state, count]) => choice(state, STATE_WORDS[state], count)))];
}

/** Only the cells in the state chosen, and only the rows that keep one. */
export function filteredBy(shown: GridShown, state: CellState | null): GridShown {
  if (state === null) return shown;
  const cells = shown.cells.filter((cell) => cell.state === state);
  return { ...shown, cells, rows: shown.rows.filter((row) => cells.some((cell) => cell.row === row.id)) };
}

/** A button that makes these cells one after another; none where there are none to make. */
function bulkButton(label: string, cells: readonly CellShown[], act: GridActions, ariaLabel: string): HTMLButtonElement | null {
  if (cells.length === 0) return null;
  return button(`${label} (${cells.length})`, () => act.makeMany(cells), { className: "small", attrs: { "aria-label": ariaLabel, title: "Makes the cells that are missing or out of date, one after another" } });
}

function gridTable(grid: FactoryGrid, shown: GridShown, act: GridActions): HTMLElement {
  const cellAt = (row: string, column: string) => shown.cells.find((cell) => cell.row === row && cell.column === column);
  const head = h(
    "tr",
    {},
    h("th", { className: "grid-corner" }, `${grid.rowLabel} / ${grid.columnLabel}`),
    ...shown.columns.map((column) => h("th", { attrs: { scope: "col" } }, h("span", { className: "grid-head" }, column.label), bulkButton("Generate", cellsToMake(shown.cells.filter((cell) => cell.column === column.id)), act, `Generate column ${column.label}`))),
  );
  const rows = shown.rows.map((row) =>
    h(
      "tr",
      {},
      h("th", { attrs: { scope: "row" } }, h("span", { className: "grid-head" }, row.label), bulkButton("Generate", cellsToMake(shown.cells.filter((cell) => cell.row === row.id)), act, `Generate row ${row.label}`)),
      ...shown.columns.map((column) => {
        const cell = cellAt(row.id, column.id);
        return cell ? cellBox(cell, `${row.label} ${column.label}`, shown.opened?.cell, act) : h("td", { className: "grid-none" });
      }),
    )
  );
  return h("table", { className: "grid" }, h("thead", {}, head), h("tbody", {}, ...rows));
}

function cellBox(cell: CellShown, name: string, opened: CellShown | undefined, act: GridActions): HTMLElement {
  const isOpened = opened?.row === cell.row && opened.column === cell.column;
  const picture = cell.picture ? h("img", { attrs: { src: cell.picture, alt: "", loading: "lazy" } }) : h("span", { className: "cell-empty" }, "No picture yet");
  return h(
    "td",
    { className: `grid-cell ${cell.state}${isOpened ? " opened" : ""}`, attrs: { "data-cell": `${cell.row}/${cell.column}`, "data-state": cell.state } },
    h("button", { className: "cell-picture", attrs: { type: "button", "aria-label": `Open ${name}` }, on: { click: () => act.open(cell.row, cell.column) } }, picture),
    h("span", { className: `cell-state ${cell.state}` }, STATE_WORDS[cell.state]),
    h("span", { className: "cell-line", attrs: { title: cellLine(cell) } }, cellLine(cell)),
    makeButton(cell, name, act, () => act.open(cell.row, cell.column)),
  );
}

/** What a cell's tool says, or that it waits its turn, or why it can't be made yet. */
export function cellLine(cell: CellShown): string {
  if (cell.making) return cell.making.line;
  if (cell.waiting) return "Waiting its turn…";
  return cell.cannot ?? "";
}

/** Whether a cell is busy: being made, or waiting its turn. */
export const isBusy = (cell: CellShown) => cell.making?.busy === true || cell.waiting;

/**
 * Generate for a cell not made yet or out of date; "Not right?" for one made, which opens it to try
 * again; neither can be pressed while it is made or waits. None where it can't be made. The button is named after the cell.
 */
export function makeButton(cell: CellShown, name: string, act: GridActions, notRight: () => void): HTMLButtonElement | null {
  if (cell.state === "cannot") return null;
  const made = cell.state === "ready";
  const make = made
    ? button("Not right?", notRight, { className: "small", attrs: { "aria-label": `${name} is not right`, title: "Opens it to make more tries and pick one" } })
    : button("Generate", () => act.make(cell.row, cell.column), { className: "small", attrs: { "aria-label": `Generate ${name}` } });
  make.disabled = isBusy(cell);
  return make;
}

/**
 * The opened cell: its state, Generate where it is missing or out of date, "Not right?" with a note
 * (where notes steer it) and more tries, its versions to put one back in use, and the pictures of each
 * step its tool took, side by side, to see where a step goes wrong.
 */
export function cellDetails(shown: GridShown, opened: OpenedShown, act: GridActions): HTMLElement {
  const { cell, steps } = opened;
  const name = `${labelOf(shown.rows, cell.row)} · ${labelOf(shown.columns, cell.column)}`;
  const pictures = [...(cell.picture ? [{ url: cell.picture, caption: "Result" }] : []), ...steps.map((url) => ({ url, caption: stepName(url) }))];
  const generate = cell.state === "missing" || cell.state === "outdated" ? [makeButton(cell, name, act, () => undefined)] : [];
  return h(
    "section",
    { className: "cell-details", attrs: { "data-testid": "cell-details", "aria-label": name } },
    h(
      "div",
      { className: "cell-details-head" },
      h("h3", {}, name),
      h("span", { className: `cell-state ${cell.state}` }, STATE_WORDS[cell.state]),
      ...generate,
      button("Close", () => act.close(), { className: "small" }),
    ),
    cell.picture ? notRightBox(cell, name, shown.notes, act) : null,
    ...(opened.versions.length > 1 ? [h("h4", { className: "details-label" }, "Versions, newest first"), versionStrip(opened.versions, cell, name, act)] : []),
    pictures.length > 0 ? h("h4", { className: "details-label" }, "How the one in use was made") : null,
    pictures.length > 0
      ? h("div", { className: "cell-steps" }, ...pictures.map((picture) => h("figure", { className: "cell-step" }, h("img", { attrs: { src: picture.url, alt: picture.caption } }), h("figcaption", {}, picture.caption))))
      : h("p", { className: "muted" }, "No pictures of its steps yet: generate it to see each step."),
  );
}

/** What isn't right, where a note steers the cell, and the button that makes more tries of it. */
function notRightBox(cell: CellShown, name: string, notes: GridShown["notes"], act: GridActions): HTMLElement {
  const more = button(`Make ${TRIES} more`, () => act.tryMore(cell.row, cell.column), { className: "small primary", attrs: { "aria-label": `Make ${TRIES} more of ${name}` } });
  more.disabled = isBusy(cell);
  return h(
    "div",
    { className: "not-right" },
    h("span", { className: "not-right-title" }, "Not right?"),
    notes ? noteInput(act.noteOf(cell.row, cell.column), (text) => act.setNote(text, cell.row, cell.column), `What isn't right about ${name}`, notes.suchAs) : null,
    more,
    h("span", { className: "muted" }, notes ? "Each try is drawn anew, with your note. Pick the one you like below." : "Each try comes out differently. Pick the one you like below."),
  );
}

/** A box for a note on what to change, kept as it is typed. */
export function noteInput(value: string, set: (text: string) => void, label: string, suchAs: string): HTMLInputElement {
  const input = h("input", { className: "note", attrs: { type: "text", "aria-label": label, placeholder: `What to change, such as: ${suchAs}` } });
  input.value = value;
  input.addEventListener("input", () => set(input.value));
  return input;
}

/** Every version of the cell kept on this machine, newest first: the one in use marked, any other put in use with a click. */
function versionStrip(versions: readonly VersionShown[], cell: CellShown, name: string, act: GridActions): HTMLElement {
  return h(
    "div",
    { className: "versions", attrs: { "aria-label": `Versions of ${name}` } },
    ...versions.map((version) => {
      const choose = version.inUse ? h("span", { className: "in-use" }, "In use") : button("Use", () => act.use(cell.row, cell.column, version.id), { className: "small", attrs: { "aria-label": `Use version ${version.id} of ${name}` } });
      if (choose instanceof HTMLButtonElement) choose.disabled = isBusy(cell);
      return h(
        "figure",
        { className: `version${version.inUse ? " in-use" : ""}`, attrs: { "data-version": version.id } },
        h("img", { attrs: { src: version.picture, alt: `Version ${version.id}`, loading: "lazy" } }),
        h("figcaption", {}, version.note ? h("span", { className: "version-note", attrs: { title: version.note } }, version.note) : null, choose),
      );
    }),
  );
}

function labelOf(items: readonly GridItem[], id: string): string {
  return items.find((item) => item.id === id)?.label ?? id;
}

/** A step picture's name, from where it is read: its file name without the extension or the version. */
function stepName(url: string): string {
  const file = decodeURIComponent(url.split("?")[0]?.split("/").at(-1) ?? "");
  return file.replace(/\.[a-z]+$/i, "");
}
