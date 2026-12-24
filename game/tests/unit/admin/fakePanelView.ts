import type { JsonObject } from "../../../admin/editor/json.ts";
import type { PanelView } from "../../../admin/editor/schema.ts";

/** The editor as a panel sees it: content that tests change, and the models made so far. */
export class FakeView implements PanelView {
  readonly collection: string;
  readonly recordId: string;
  records = new Map<string, JsonObject[]>();
  made = new Set<string>();
  /** The cells grids made, as `grid/row/column`. */
  cells = new Set<string>();
  /** The id of the item the user opened last in each list. */
  opened = new Map<string, string>();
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

  openedItem(list: string): string | null {
    return this.opened.get(list) ?? null;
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
