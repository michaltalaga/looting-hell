import type { ComparisonSort } from "../comparison.ts";
import { idOf, textOf } from "../json.ts";
import type { Collection, Comparison } from "../schema.ts";
import type { Workspace } from "../workspace.ts";
import { comparisonTable } from "./comparisonTable.ts";
import { button, h } from "./dom.ts";
import { adder, fieldsEditor } from "./fieldEditors.ts";

/** What the main area shows: one record, or one comparison. Kept in the address after `#`, so a reload stays there. */
export type Place = { readonly kind: "record"; readonly collection: string; readonly id: string } | { readonly kind: "comparison"; readonly id: string };

export function placeToHash(place: Place): string {
  return place.kind === "record" ? `#record/${place.collection}/${place.id}` : `#compare/${place.id}`;
}

export function placeFromHash(hash: string): Place | null {
  const [kind, first, second] = hash.replace(/^#/, "").split("/").map(decodeURIComponent);
  if (kind === "record" && first && second) return { kind: "record", collection: first, id: second };
  if (kind === "compare" && first) return { kind: "comparison", id: first };
  return null;
}

/** Where the app keeps its place: the browser's address, or a variable in tests. */
export interface PlaceKeeper {
  get(): Place | null;
  set(place: Place): void;
}

/**
 * The editor's page: a bar with the save button, a list of everything that can be edited,
 * the problems the game's checks find, and the record or comparison being edited.
 */
export class EditorApp {
  private readonly workspace: Workspace;
  private readonly places: PlaceKeeper;
  private readonly bar = h("header", { className: "bar" });
  private readonly sidebar = h("nav", { className: "sidebar" });
  private readonly problems = h("section", { className: "problems", attrs: { "data-testid": "problems" } });
  private readonly main = h("main", { className: "main" });
  private status = "";
  private sort: ComparisonSort | null = null;

  constructor(workspace: Workspace, places: PlaceKeeper) {
    this.workspace = workspace;
    this.places = places;
  }

  mount(root: HTMLElement): () => void {
    root.replaceChildren(this.bar, h("div", { className: "body" }, this.sidebar, h("div", { className: "content" }, this.problems, this.main)));
    const stop = this.workspace.onChange(() => this.drawChrome());
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void this.save();
      }
    };
    root.ownerDocument.addEventListener("keydown", onKey);
    this.drawChrome();
    this.drawMain();
    return () => {
      stop();
      root.ownerDocument.removeEventListener("keydown", onKey);
    };
  }

  /** Shows another place, as after a click in the list or a change of the address. */
  go(place: Place): void {
    this.places.set(place);
    this.sort = null;
    this.status = "";
    this.drawChrome();
    this.drawMain();
  }

  async save(): Promise<void> {
    const result = await this.workspace.save();
    if (result.kind === "saved") this.status = result.count === 1 ? "Saved 1 file change." : `Saved ${result.count} file changes.`;
    else if (result.kind === "refused") this.status = "Not saved: fix the problems first.";
    else this.status = `Not saved: ${result.error}`;
    this.drawChrome();
  }

  private place(): Place | null {
    return this.places.get() ?? this.firstPlace();
  }

  private firstPlace(): Place | null {
    const [comparison] = this.workspace.content.comparisons;
    if (comparison) return { kind: "comparison", id: comparison.id };
    const collection = this.workspace.content.collections.find((candidate) => this.workspace.records(candidate.id).length > 0);
    const [record] = collection ? this.workspace.records(collection.id) : [];
    return collection && record ? { kind: "record", collection: collection.id, id: idOf(record) } : null;
  }

  /** The bar, the list and the problems: drawn again on every edit, since they hold no inputs being typed in. */
  private drawChrome(): void {
    this.drawBar();
    this.drawSidebar();
    this.drawProblems();
  }

  private drawBar(): void {
    const unsaved = this.workspace.unsavedCount();
    const problems = this.workspace.problems().length;
    const save = button("Save", () => void this.save(), { className: "primary", attrs: { "aria-keyshortcuts": "Control+S" } });
    save.disabled = unsaved === 0 || problems > 0;
    this.bar.replaceChildren(
      h("h1", {}, this.workspace.content.title),
      h("span", { className: "status", attrs: { "data-testid": "status", role: "status" } }, this.status),
      h("span", { className: unsaved > 0 ? "unsaved" : "unsaved none", attrs: { "data-testid": "unsaved" } }, unsaved === 0 ? "All saved" : unsaved === 1 ? "1 unsaved change" : `${unsaved} unsaved changes`),
      save,
    );
  }

  private drawSidebar(): void {
    const here = this.place();
    const link = (label: string, place: Place, unsaved: boolean) => {
      const current = here !== null && placeToHash(here) === placeToHash(place);
      return button(label, () => this.go(place), { className: `link${current ? " current" : ""}${unsaved ? " unsaved-dot" : ""}`, attrs: current ? { "aria-current": "page" } : {} });
    };
    const comparisons = this.workspace.content.comparisons;
    this.sidebar.replaceChildren(
      ...(comparisons.length > 0 ? [h("section", {}, h("h2", {}, "Compare"), ...comparisons.map((comparison) => link(comparison.label, { kind: "comparison", id: comparison.id }, false)))] : []),
      ...this.workspace.content.collections.map((collection) =>
        h(
          "section",
          { attrs: { "data-collection": collection.id } },
          h("h2", {}, collection.label),
          ...this.workspace.records(collection.id).map((record) => link(textOf(record[collection.schema.titleKey], idOf(record)), { kind: "record", collection: collection.id, id: idOf(record) }, this.workspace.isUnsaved(collection.id, record))),
          collection.canAdd && adder(collection.itemLabel, (name) => this.add(collection, name)),
        )
      ),
    );
  }

  private drawProblems(): void {
    const problems = this.workspace.problems();
    this.problems.hidden = problems.length === 0;
    this.problems.replaceChildren(h("h2", {}, problems.length === 1 ? "1 problem" : `${problems.length} problems`), h("ul", {}, ...problems.map((problem) => h("li", {}, problem))));
  }

  private add(collection: Collection, name: string): void {
    const record = this.workspace.add(collection.id, name);
    this.go({ kind: "record", collection: collection.id, id: idOf(record) });
  }

  /** The main area: drawn again only when inputs come or go, so typing never loses its place. */
  private drawMain(): void {
    const scroll = this.main.scrollTop;
    const place = this.place();
    const comparison = place?.kind === "comparison" ? this.workspace.content.comparisons.find((candidate) => candidate.id === place.id) : undefined;
    if (comparison) this.main.replaceChildren(this.comparisonView(comparison));
    else if (place?.kind === "record") this.main.replaceChildren(this.recordView(place.collection, place.id));
    else this.main.replaceChildren(h("p", { className: "muted" }, "Nothing to edit."));
    this.main.scrollTop = scroll;
  }

  private comparisonView(comparison: Comparison): HTMLElement {
    const onSort = (sort: ComparisonSort) => {
      this.sort = sort;
      this.drawMain();
    };
    return h("div", { className: "view" }, h("h2", { className: "view-title" }, comparison.label), comparisonTable(this.workspace, comparison, this.sort, onSort, () => this.drawMain()));
  }

  private recordView(collectionId: string, recordId: string): HTMLElement {
    const collection = this.workspace.collection(collectionId);
    const record = this.workspace.record(collectionId, recordId);
    if (!collection || !record) return h("p", { className: "muted" }, "This record isn't there any more.");
    const title = h("h2", { className: "view-title" }, textOf(record[collection.schema.titleKey], recordId));
    const target = { workspace: this.workspace, collectionId, recordId, redraw: () => this.drawMain() };
    return h("div", { className: "view", attrs: { "data-record": `${collectionId}/${recordId}` } }, title, h("div", { className: "record-fields" }, ...fieldsEditor(collection.schema, target, [], (text) => (title.textContent = text))));
  }
}
