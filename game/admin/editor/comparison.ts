import { asArray, idOf, isJsonObject, textOf } from "./json.ts";
import type { Json, JsonObject } from "./json.ts";
import { getAt } from "./paths.ts";
import type { Path } from "./paths.ts";
import { fieldAt, titleOf } from "./schema.ts";
import type { Comparison, Field } from "./schema.ts";
import type { Workspace } from "./workspace.ts";

export interface ComparisonColumn {
  readonly key: string;
  readonly field: Field;
  /** Where the column's value sits inside an item. */
  readonly path: Path;
}

export interface ComparisonRow {
  readonly recordId: string;
  readonly recordTitle: string;
  readonly item: JsonObject;
  /** The item by its name, or by its record's where it has none. */
  readonly itemTitle: string;
  /** Where the item sits inside its record. */
  readonly path: Path;
}

export interface ComparisonSort {
  readonly column: string;
  readonly descending: boolean;
}

/** The columns of a comparison that its collection's schema knows; others are left out. */
export function comparisonColumns(workspace: Workspace, comparison: Comparison): readonly ComparisonColumn[] {
  const collection = workspace.collection(comparison.collection);
  const list = collection && fieldAt(collection.schema, comparison.list);
  if (list?.kind !== "list") return [];
  return comparison.columns.flatMap((key) => {
    const field = fieldAt(list.item, key);
    return field ? [{ key, field, path: key.split(".") }] : [];
  });
}

/** One row for each item of the list, record by record, in the order given or sorted by one column. */
export function comparisonRows(workspace: Workspace, comparison: Comparison, sort: ComparisonSort | null = null): readonly ComparisonRow[] {
  const collection = workspace.collection(comparison.collection);
  const list = collection && fieldAt(collection.schema, comparison.list);
  if (!collection || list?.kind !== "list") return [];
  const rows = workspace.records(comparison.collection).flatMap((record) => {
    const recordTitle = titleOf(collection.schema, record);
    return asArray(record[comparison.list]).flatMap((item, index) =>
      isJsonObject(item)
        ? [{ recordId: idOf(record), recordTitle, item, itemTitle: titleOf(list.item, item, recordTitle), path: [comparison.list, index] }]
        : []
    );
  });
  if (!sort) return rows;
  const path = sort.column.split(".");
  const direction = sort.descending ? -1 : 1;
  return [...rows].sort((a, b) => direction * compareValues(getAt(a.item, path), getAt(b.item, path)));
}

function compareValues(a: Json | undefined, b: Json | undefined): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return textOf(a).localeCompare(textOf(b));
}
