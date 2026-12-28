import { idOf } from "../json.ts";
import type { Path } from "../paths.ts";
import type { Field, ListField, RecordSchema } from "../schema.ts";
import { button, h } from "./dom.ts";
import type { EditTarget } from "./editTarget.ts";
import type { ListedItem } from "./listEditor.ts";
import type { InnerFields, ValueInput } from "./kinds/fieldKind.ts";

/** A column of a table of items: a field that one input sets, and where it is in the item. */
interface RowColumn {
  readonly label: string;
  readonly input: ValueInput;
  readonly path: Path;
}

/** A list's items as the rows of a table, a column for each value, those inside groups too: for items of a few short fields. */
export function itemRows(list: ListField, target: EditTarget, items: readonly ListedItem[], inner: InnerFields): HTMLElement {
  const columns = columnsOf(list.item, inner);
  return h(
    "table",
    { className: "item-rows" },
    h("thead", {}, h("tr", {}, ...columns.map(({ label }) => h("th", { attrs: { scope: "col" } }, label)), h("th"))),
    h("tbody", {}, ...items.map((item) => itemRow(columns, target, item))),
  );
}

function columnsOf(schema: RecordSchema, inner: InnerFields): RowColumn[] {
  const flat = (fields: readonly Field[], path: Path): RowColumn[] =>
    fields.flatMap((field): RowColumn[] => {
      if (field.hidden) return [];
      if (field.kind === "group") return flat(field.fields, [...path, field.key]);
      const input = inner.input(field);
      return input ? [{ label: field.label, input, path: [...path, field.key] }] : [];
    });
  return flat(schema.fields, []);
}

function itemRow(columns: readonly RowColumn[], target: EditTarget, { item, path, title, remove }: ListedItem): HTMLElement {
  const cells = columns.map((column) => {
    const input = column.input(target, [...path, ...column.path]);
    input.setAttribute("aria-label", `${column.label} of ${title}`);
    return h("td", {}, input);
  });
  return h("tr", { attrs: { "data-item": idOf(item) || String(path.at(-1)) } }, ...cells, h("td", {}, button("×", remove, { className: "chip-remove", attrs: { "aria-label": `Remove ${title}` } })));
}
