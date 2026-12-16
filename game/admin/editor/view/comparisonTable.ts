import { comparisonColumns, comparisonRows } from "../comparison.ts";
import type { ComparisonColumn, ComparisonRow, ComparisonSort } from "../comparison.ts";
import { asArray, idOf, isJsonObject, textOf } from "../json.ts";
import type { Json } from "../json.ts";
import { getAt } from "../paths.ts";
import type { Comparison, RefsField } from "../schema.ts";
import type { Workspace } from "../workspace.ts";
import { button, h } from "./dom.ts";
import type { EditTarget } from "./editTarget.ts";
import { checkbox, numberInput, recordChoices, referencedId, textInput } from "./fieldEditors.ts";

/** Every item of the comparison's list in one table, each value editable in place, sorted by a column on a click of its heading. */
export function comparisonTable(workspace: Workspace, comparison: Comparison, sort: ComparisonSort | null, onSort: (sort: ComparisonSort) => void, redraw: () => void): HTMLElement {
  const columns = comparisonColumns(workspace, comparison);
  const collectionLabel = workspace.collection(comparison.collection)?.itemLabel ?? comparison.collection;
  const heading = (column: ComparisonColumn) => {
    const active = sort?.column === column.key;
    const next = { column: column.key, descending: active ? !sort.descending : column.field.kind === "number" };
    const arrow = active ? (sort.descending ? " ▼" : " ▲") : "";
    return h("th", { attrs: active ? { "aria-sort": sort.descending ? "descending" : "ascending" } : {} }, button(`${column.field.label}${arrow}`, () => onSort(next), { className: "sort" }));
  };
  const rows = comparisonRows(workspace, comparison, sort).map((row) => tableRow(workspace, comparison, row, columns, redraw));
  return h(
    "table",
    { className: "comparison", attrs: { "data-testid": `comparison-${comparison.id}` } },
    h("thead", {}, h("tr", {}, h("th", { className: "owner" }, capitalised(collectionLabel)), ...columns.map(heading))),
    h("tbody", {}, ...rows),
  );
}

function tableRow(workspace: Workspace, comparison: Comparison, row: ComparisonRow, columns: readonly ComparisonColumn[], redraw: () => void): HTMLElement {
  const target: EditTarget = { workspace, collectionId: comparison.collection, recordId: row.recordId, redraw };
  const itemId = typeof row.item["id"] === "string" ? row.item["id"] : "";
  return h("tr", { attrs: { "data-row": `${row.recordId}/${itemId}` } }, h("td", { className: "owner" }, row.recordTitle), ...columns.map((column) => h("td", { attrs: { "data-column": column.key } }, cell(column, target, row))));
}

function cell(column: ComparisonColumn, target: EditTarget, row: ComparisonRow): HTMLElement {
  const path = [...row.path, ...column.path];
  const field = column.field;
  const input = field.kind === "number" ? numberInput(field, target, path) : field.kind === "boolean" ? checkbox(field, target, path) : field.kind === "text" ? textInput(field, target, path) : null;
  if (field.kind === "refs") return h("span", { className: "muted" }, refLabels(field, target, getAt(row.item, column.path)));
  if (!input) return h("span", { className: "muted" }, summary(getAt(row.item, column.path)));
  input.setAttribute("aria-label", `${field.label} of ${textOf(row.item["name"], row.recordTitle)}`);
  return input;
}

/** References by the names of what they refer to. */
function refLabels(field: RefsField, target: EditTarget, value: Json | undefined): string {
  const choices = recordChoices(target, field.collection);
  return asArray(value)
    .map((entry) => referencedId(field, entry))
    .map((id) => choices.find((choice) => choice.id === id)?.label ?? id)
    .join(", ");
}

/** A value no input edits in a table, as words. */
function summary(value: Json | undefined): string {
  if (Array.isArray(value)) return value.map((entry) => summary(entry)).join(", ");
  if (isJsonObject(value)) return idOf(value);
  return textOf(value);
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
