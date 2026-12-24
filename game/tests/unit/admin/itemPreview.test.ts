// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Collection, Field, PanelView, RecordPanel } from "../../../admin/editor/schema.ts";
import { EditorApp } from "../../../admin/editor/view/editorApp.ts";
import type { Place } from "../../../admin/editor/view/editorApp.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { BANDS_CONTENT, MemoryStore, bandsData } from "./support.ts";

let root: HTMLElement;
let app: EditorApp;
let workspace: Workspace;
let unmount: () => void;
let panel: PanelView;
let told: number;

/** Bands whose members are lines that fold, shown one at a time beside the band when `previewed`. */
function content(previewed: boolean) {
  const lines = (field: Field): Field => (field.kind === "list" && field.key === "members" ? { ...field, layout: "folded", previewed } : field);
  const folded = (collection: Collection): Collection => ({ ...collection, schema: { ...collection.schema, fields: collection.schema.fields.map(lines) } });
  const beside: RecordPanel = {
    collection: "bands",
    mount: (_host, view) => {
      panel = view;
      return view.onChange(() => told++);
    },
  };
  const bands = BANDS_CONTENT();
  return { ...bands, collections: bands.collections.map((collection) => (collection.id === "bands" ? folded(collection) : collection)), panels: [beside] };
}

async function open({ previewed = true } = {}): Promise<void> {
  let place: Place | null = { kind: "record", collection: "bands", id: "loud" };
  workspace = new Workspace(content(previewed), new MemoryStore(bandsData()));
  await workspace.load();
  app = new EditorApp(workspace, { get: () => place, set: (next) => (place = next) });
  unmount = app.mount(root);
}

beforeEach(() => {
  told = 0;
  root = document.createElement("div");
  document.body.append(root);
});

afterEach(() => {
  unmount();
  root.remove();
});

const line = (id: string) => root.querySelector<HTMLDetailsElement>(`details[data-item="${id}"]`)!;
const glasses = () => [...root.querySelectorAll<HTMLButtonElement>('button[aria-label^="Preview "]')];
const glass = (id: string) => line(id).querySelector<HTMLButtonElement>('button[aria-label^="Preview "]')!;
/** The lines marked as shown in the preview. */
const marked = () => glasses().filter((button) => button.getAttribute("aria-pressed") === "true").map((button) => button.closest("[data-item]")!.getAttribute("data-item"));

describe("a list whose items are shown one at a time in a panel", () => {
  it("has a magnifying glass on each line, the first item shown until another is asked for", async () => {
    await open();
    expect(glasses()).toHaveLength(2);
    expect(panel.previewedItem("members")).toBe("ann");
    expect(marked()).toEqual(["ann"]);
  });

  it("turns the panel to an item at a click on its glass, without opening its line, and never shows two", async () => {
    await open();
    glass("bo").click();
    expect(panel.previewedItem("members")).toBe("bo");
    expect(marked()).toEqual(["bo"]);
    expect(line("bo").open).toBe(false);
    expect(told).toBe(1);
    glass("ann").click();
    expect(marked()).toEqual(["ann"]);
  });

  it("turns to an item whose line is unfolded too, and stays there when it is folded", async () => {
    await open();
    line("bo").querySelector("summary")!.click();
    expect(line("bo").open).toBe(true);
    expect(marked()).toEqual(["bo"]);
    glass("ann").click();
    line("bo").querySelector("summary")!.click();
    expect(line("bo").open).toBe(false);
    expect(marked()).toEqual(["ann"]);
  });

  it("goes back to the first when the one shown is removed, or another record is opened", async () => {
    await open();
    glass("bo").click();
    line("bo").querySelector<HTMLButtonElement>('button[aria-label="Remove Bo"]')!.click();
    expect(panel.previewedItem("members")).toBe("ann");
    app.go({ kind: "record", collection: "bands", id: "quiet" });
    expect(panel.previewedItem("members")).toBe("cy");
    expect(marked()).toEqual(["cy"]);
  });

  it("opens an item just added and turns the panel to it", async () => {
    await open();
    root.querySelector<HTMLInputElement>('input[aria-label="Name of the new member"]')!.value = "Di";
    root.querySelector<HTMLButtonElement>('button[aria-label="Add the new member"]')!.click();
    expect(line("di").open).toBe(true);
    expect(line("bo").open).toBe(false);
    expect(panel.previewedItem("members")).toBe("di");
    expect(marked()).toEqual(["di"]);
  });

  it("has no glasses where no panel shows its items", async () => {
    await open({ previewed: false });
    expect(line("bo")).not.toBeNull();
    expect(glasses()).toEqual([]);
  });
});
