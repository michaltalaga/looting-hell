import type { ContentStore } from "./contentStore.ts";
import { idOf, isSameJson } from "./json.ts";
import type { Json, JsonObject } from "./json.ts";
import { setInRecord } from "./paths.ts";
import type { Path } from "./paths.ts";
import type { Collection, ContentSnapshot, EditorContent } from "./schema.ts";
import { messageOf } from "./messageOf.ts";

export type SaveResult =
  | { readonly kind: "saved"; readonly count: number }
  | { readonly kind: "refused"; readonly problems: readonly string[] }
  | { readonly kind: "failed"; readonly error: string };

type Listener = () => void;

/**
 * The content being edited: what was last read or saved, and what has changed since.
 * Records are never changed in place, and one edited back to what was saved is the saved copy again, so a
 * record is another one than its saved copy exactly when it differs from it.
 */
export class Workspace {
  private saved = new Map<string, ReadonlyMap<string, JsonObject>>();
  private current = new Map<string, readonly JsonObject[]>();
  /** What the last discard threw away, until something is edited after it. */
  private discarded: ReadonlyMap<string, readonly JsonObject[]> | null = null;
  private readonly listeners = new Set<Listener>();
  readonly content: EditorContent;
  private readonly store: ContentStore;

  constructor(content: EditorContent, store: ContentStore) {
    this.content = content;
    this.store = store;
  }

  async load(): Promise<void> {
    for (const collection of this.content.collections) {
      const records = collection.given ?? (await this.store.load(collection.id));
      this.current.set(collection.id, records);
      this.saved.set(collection.id, new Map(records.map((record) => [idOf(record), record])));
    }
    this.changed();
  }

  collection(collectionId: string): Collection | undefined {
    return this.content.collections.find((collection) => collection.id === collectionId);
  }

  records(collectionId: string): readonly JsonObject[] {
    return this.current.get(collectionId) ?? [];
  }

  record(collectionId: string, recordId: string): JsonObject | undefined {
    return this.records(collectionId).find((record) => idOf(record) === recordId);
  }

  edit(collectionId: string, recordId: string, path: Path, value: Json): void {
    const saved = this.saved.get(collectionId)?.get(recordId);
    const edited = (record: JsonObject) => {
      const next = setInRecord(record, path, value);
      return saved && isSameJson(next, saved) ? saved : next;
    };
    this.current.set(collectionId, this.records(collectionId).map((record) => (idOf(record) === recordId ? edited(record) : record)));
    this.discarded = null;
    this.changed();
  }

  /** Adds a record named so, with an id of its own, and returns it. */
  add(collectionId: string, name: string): JsonObject {
    const collection = this.collection(collectionId);
    if (!collection?.canAdd) throw new Error(`Records can't be added to "${collectionId}"`);
    const records = this.records(collectionId);
    const record = collection.schema.blank(records, name, this.snapshot());
    this.current.set(collectionId, [...records, record]);
    this.discarded = null;
    this.changed();
    return record;
  }

  isUnsaved(collectionId: string, record: JsonObject): boolean {
    return this.saved.get(collectionId)?.get(idOf(record)) !== record;
  }

  unsavedCount(): number {
    return this.unsaved().length;
  }

  /** Goes back to what was last saved: every edit since is dropped, and every record added. */
  discard(): void {
    this.discarded = this.current;
    this.current = new Map([...this.saved].map(([collectionId, records]) => [collectionId, [...records.values()]]));
    this.changed();
  }

  /** Whether what was discarded last can still be brought back: nothing was edited since. */
  get canBringBack(): boolean {
    return this.discarded !== null;
  }

  bringBack(): void {
    if (!this.discarded) return;
    this.current = new Map(this.discarded);
    this.discarded = null;
    this.changed();
  }

  snapshot(): ContentSnapshot {
    return new Map(this.current);
  }

  problems(): readonly string[] {
    return this.content.check.problems(this.snapshot());
  }

  /** Writes every changed record, unless the game's checks find problems. */
  async save(): Promise<SaveResult> {
    const problems = this.problems();
    if (problems.length > 0) return { kind: "refused", problems };
    const unsaved = this.unsaved();
    try {
      for (const { collectionId, record } of unsaved) {
        await this.store.save(collectionId, record);
        this.saved.set(collectionId, new Map([...(this.saved.get(collectionId) ?? []), [idOf(record), record]]));
      }
    } catch (error) {
      this.changed();
      return { kind: "failed", error: messageOf(error) };
    }
    this.changed();
    return { kind: "saved", count: unsaved.length };
  }

  onChange(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private unsaved(): { collectionId: string; record: JsonObject }[] {
    return [...this.current].flatMap(([collectionId, records]) => records.filter((record) => this.isUnsaved(collectionId, record)).map((record) => ({ collectionId, record })));
  }

  private changed(): void {
    for (const listener of [...this.listeners]) listener();
  }
}
