import { asArray, idOf, isJsonObject } from "../../../admin/editor/json.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { ChosenThings, PanelView } from "../../../admin/editor/schema.ts";

/** The editor as a panel sees it: content that tests change, and the models made so far. */
export class FakeView implements PanelView {
  readonly collection: string;
  readonly recordId: string;
  records = new Map<string, JsonObject[]>();
  made = new Set<string>();
  /** The cells grids made, as `grid/row/column`. */
  cells = new Set<string>();
  /** The id of the item the user turned to last in each list. */
  turnedTo = new Map<string, string>();
  /** What lies over the panel, where it lays anything there. */
  chosen?: ChosenThings;
  private readonly listeners = new Set<() => void>();

  constructor(collection: string, recordId: string) {
    this.collection = collection;
    this.recordId = recordId;
  }

  content() {
    return this.records;
  }

  madeFileUrl(collection: string, recordId: string): string | null {
    return this.made.has(`${collection}/${recordId}`) ? `/${collection}/${recordId}.glb` : null;
  }

  cellModelUrl(gridId: string, rowId: string, columnId: string): string | null {
    const cell = `${gridId}/${rowId}/${columnId}`;
    return this.cells.has(cell) ? `/bodies/${cell}.glb` : null;
  }

  previewedItem(list: string): string | null {
    const record = this.records.get(this.collection)?.find((candidate) => idOf(candidate) === this.recordId);
    const first = asArray(record?.[list]).find(isJsonObject);
    return this.turnedTo.get(list) ?? (first ? idOf(first) : null);
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  changed(): void {
    for (const listener of this.listeners) listener();
  }

  get listening(): number {
    return this.listeners.size;
  }
}
