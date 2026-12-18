import type { GridItem } from "../grids.ts";
import { button, h } from "./dom.ts";
import { STATE_ORDER, STATE_WORDS, cellDetails, cellLine, cellsToMake } from "./gridTable.ts";
import type { CellShown, GridActions, GridShown } from "./gridTable.ts";

/**
 * One row of a grid on its record's page, such as a warband's UI kit: how many pieces stand how, one
 * Generate for all that are missing or out of date, a tile per piece, and the opened piece's steps.
 */
export function rowSection(label: string, shown: GridShown, act: GridActions): HTMLElement[] {
  const reasons = [...new Set(shown.cells.flatMap((cell) => (cell.cannot ? [cell.cannot] : [])))];
  return [
    rowHead(label, shown, act),
    ...reasons.map((reason) => h("p", { className: "grid-row-note" }, reason)),
    shown.problem ? h("p", { className: "grid-problem", attrs: { role: "alert" } }, shown.problem) : null,
    h("div", { className: "grid-tiles" }, ...shown.cells.map((cell) => tile(cell, labelOf(shown.columns, cell.column), shown.opened?.cell, act))),
    shown.opened ? cellDetails(shown, shown.opened, act) : null,
  ].filter((element) => element !== null);
}

function rowHead(label: string, shown: GridShown, act: GridActions): HTMLElement {
  const toMake = cellsToMake(shown.cells);
  const counts = STATE_ORDER.map((state) => [state, shown.cells.filter((cell) => cell.state === state).length] as const).filter(([, count]) => count > 0);
  const make = button(`Generate (${toMake.length})`, () => act.makeMany(toMake), { className: "small primary", attrs: { "aria-label": `Generate what ${label} is missing`, title: "Makes the missing and out of date pieces, one after another" } });
  make.disabled = toMake.length === 0;
  return h(
    "div",
    { className: "grid-row-head" },
    h("h3", {}, label),
    ...counts.map(([state, count]) => h("span", { className: `cell-count ${state}`, attrs: { "data-count": state } }, `${count} ${STATE_WORDS[state].toLowerCase()}`)),
    make,
  );
}

/** A piece: its picture where it was made, its name and state, and a button that makes it, or makes it again. */
function tile(cell: CellShown, name: string, opened: CellShown | undefined, act: GridActions): HTMLElement {
  const isOpened = opened?.row === cell.row && opened.column === cell.column;
  const picture = cell.picture ? h("img", { attrs: { src: cell.picture, alt: "", loading: "lazy" } }) : h("span", { className: "cell-empty" }, "Not made yet");
  const make = button(cell.state === "missing" || cell.state === "cannot" ? "Generate" : "Again", () => act.make(cell.row, cell.column), { className: "small", attrs: { "aria-label": `Generate ${name}` } });
  make.disabled = cell.state === "cannot" || cell.making?.busy === true || cell.waiting;
  return h(
    "div",
    { className: `grid-tile ${cell.state}${isOpened ? " opened" : ""}`, attrs: { "data-cell": `${cell.row}/${cell.column}`, "data-state": cell.state } },
    h("button", { className: "cell-picture", attrs: { type: "button", "aria-label": `Open ${name}`, title: "Shows the pictures of each step" }, on: { click: () => act.open(cell.row, cell.column) } }, picture),
    h("span", { className: "tile-name" }, name),
    h("span", { className: `cell-state ${cell.state}` }, STATE_WORDS[cell.state]),
    h("span", { className: "cell-line", attrs: { title: tileLine(cell) } }, tileLine(cell)),
    make,
  );
}

/** What the tile's tool says or that it waits; why it can't be made is said once, above the tiles. */
function tileLine(cell: CellShown): string {
  return cell.cannot ? "" : cellLine(cell);
}

function labelOf(items: readonly GridItem[], id: string): string {
  return items.find((item) => item.id === id)?.label ?? id;
}
