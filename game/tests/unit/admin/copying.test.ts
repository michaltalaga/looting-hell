// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { uniqueId } from "../../../admin/editor/ids.ts";
import { asArray, idOf, isJsonObject } from "../../../admin/editor/json.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { Collection, EditorContent, Field, PanelView } from "../../../admin/editor/schema.ts";
import { EditorApp } from "../../../admin/editor/view/editorApp.ts";
import type { Place } from "../../../admin/editor/view/editorApp.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { BANDS_CONTENT, MemoryStore, bandsData } from "./support.ts";

let root: HTMLElement;
let workspace: Workspace;
let unmount: () => void;
let panel: PanelView;

/** Bands whose members, lines that fold and are shown one at a time beside the band, may be copied. */
function content(): EditorContent {
  const copied = (field: Field): Field => (field.kind === "list" && field.key === "members" ? { ...field, layout: "folded", previewed: true, copy: (member, name, existing) => ({ ...member, id: uniqueId(name, existing.map(idOf)), name }) } : field);
  const bands = BANDS_CONTENT();
  const collections = bands.collections.map((collection): Collection => (collection.id === "bands" ? { ...collection, schema: { ...collection.schema, fields: collection.schema.fields.map(copied) } } : collection));
  return { ...bands, collections, panels: [{ collection: "bands", mount: (_host, view) => view.onChange(() => (panel = view)) }] };
}

beforeEach(async () => {
  root = document.createElement("div");
  document.body.append(root);
  let place: Place | null = { kind: "record", collection: "bands", id: "loud" };
  workspace = new Workspace(content(), new MemoryStore(bandsData()));
  await workspace.load();
  unmount = new EditorApp(workspace, { get: () => place, set: (next) => (place = next) }).mount(root);
});

afterEach(() => {
  unmount();
  root.remove();
});

const members = () => asArray(workspace.record("bands", "loud")?.["members"]).filter(isJsonObject);
const member = (id: string): JsonObject | undefined => members().find((candidate) => idOf(candidate) === id);
const card = (id: string) => root.querySelector<HTMLDetailsElement>(`details[data-item="${id}"]`)!;
const copyOf = (id: string) => card(id).querySelector<HTMLButtonElement>('button[aria-label^="Copy "]')!;
const nameBox = (id: string) => card(id).querySelector<HTMLInputElement>(".copying input");
const press = (input: HTMLElement, key: string) => input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

/** Copies a member under the name typed, or the one that stands in the box. */
function copy(id: string, name?: string): void {
  copyOf(id).click();
  const box = nameBox(id)!;
  if (name !== undefined) box.value = name;
  press(box, "Enter");
}

describe("copying an item of a list", () => {
  it("puts the copy right after the original, with all it holds, its line open and shown in the panel", () => {
    copy("ann", "Di");
    expect(members().map(idOf)).toEqual(["ann", "di", "bo"]);
    expect(member("di")).toEqual({ ...member("ann"), id: "di", name: "Di" });
    expect(card("di").open).toBe(true);
    expect(card("bo").open).toBe(false);
    expect(panel.previewedItem("members")).toBe("di");
  });

  it("changes nothing until a name is given: Escape or a second click shuts the box, and an empty name adds nothing", () => {
    copyOf("ann").click();
    expect(document.activeElement).toBe(nameBox("ann"));
    press(nameBox("ann")!, "Escape");
    expect(nameBox("ann")).toBeNull();
    copyOf("ann").click();
    copyOf("ann").click();
    expect(nameBox("ann")).toBeNull();
    copy("ann", "  ");
    expect(members()).toHaveLength(2);
    expect(workspace.unsavedCount()).toBe(0);
  });

  it("offers a name nobody has yet, so that copies made without typing one can be told apart", () => {
    copy("bo");
    copy("bo");
    const names = members().map(({ name }) => name);
    expect(new Set(names).size).toBe(4);
    expect(new Set(members().map(idOf)).size).toBe(4);
  });

  it("copies the item as it is edited now, and leaves each as it is when the other is changed", () => {
    workspace.edit("bands", "loud", ["members", 0, "pay", "gig"], 55);
    copy("ann", "Di");
    expect(member("di")?.["pay"]).toEqual({ gig: 55 });
    workspace.edit("bands", "loud", ["members", 1, "pay", "gig"], 5);
    expect(member("ann")?.["pay"]).toEqual({ gig: 55 });
    workspace.edit("bands", "loud", ["members", 0, "instruments"], []);
    expect(member("di")?.["instruments"]).toEqual(["drum"]);
  });

  it("copies under its new name an item just renamed", () => {
    const rename = [...card("bo").querySelectorAll("button")].find((button) => button.textContent === "Rename")!;
    rename.click();
    const box = card("bo").querySelector<HTMLInputElement>(".rename input")!;
    box.value = "Bob";
    box.dispatchEvent(new Event("input"));
    press(box, "Enter");
    expect(copyOf("bo").getAttribute("aria-label")).toBe("Copy Bob");
    copyOf("bo").click();
    expect(nameBox("bo")!.value).toMatch(/^Bob/);
  });

  it("is offered only in lists that say how their items are copied", () => {
    expect(root.querySelectorAll('button[aria-label^="Copy "]')).toHaveLength(2);
    expect(root.querySelectorAll('[aria-label="Remove Opener"]')).toHaveLength(1);
  });
});
