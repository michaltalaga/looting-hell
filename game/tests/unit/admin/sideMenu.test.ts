// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { MenuEntry } from "../../../admin/editor/menu.ts";
import { MemoryOpenSections } from "../../../admin/editor/openSections.ts";
import type { EditorContent, Field } from "../../../admin/editor/schema.ts";
import { EditorApp } from "../../../admin/editor/view/editorApp.ts";
import type { Place } from "../../../admin/editor/view/editorApp.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { BANDS_CONTENT, MemoryStore, bandsData } from "./support.ts";

const MENU: readonly MenuEntry[] = [
  { kind: "group", label: "Music", openAtFirst: true, entries: [{ kind: "records", collection: "bands", inline: true }, { kind: "comparison", id: "members" }] },
  {
    kind: "group",
    label: "Things",
    entries: [
      { kind: "records", collection: "instruments", label: "Priced", itemLabel: "priced instrument", only: { key: "price", has: true } },
      { kind: "records", collection: "instruments", label: "Free", itemLabel: "free instrument", only: { key: "price", has: false } },
    ],
  },
];
const PRICE: Field = { kind: "group", key: "price", label: "Price", optional: true, fields: [{ kind: "number", key: "coins", label: "Coins", min: 2, max: 9 }] };

/** The bands' content with instruments that may have a price, and a menu that tells those apart. */
function content(): EditorContent {
  const bands = BANDS_CONTENT();
  return { ...bands, menu: MENU, collections: bands.collections.map((collection) => (collection.id === "instruments" ? { ...collection, schema: { ...collection.schema, fields: [...collection.schema.fields, PRICE] } } : collection)) };
}

let root: HTMLElement;
let workspace: Workspace;
let app: EditorApp;
let place: Place | null;
let sections: MemoryOpenSections;
let unmount: () => void;

async function open(at: Place | null): Promise<void> {
  place = at;
  workspace = new Workspace(content(), new MemoryStore(bandsData()));
  await workspace.load();
  sections = new MemoryOpenSections();
  app = new EditorApp(workspace, { get: () => place, set: (next) => (place = next) }, { sections });
  unmount = app.mount(root);
}

beforeEach(() => {
  root = document.createElement("div");
  document.body.append(root);
});

afterEach(() => {
  unmount();
  root.remove();
});

const branch = (label: string) => root.querySelector<HTMLDetailsElement>(`[data-branch="${label}"]`);
const line = (label: string) => [...root.querySelectorAll<HTMLButtonElement>(".menu button")].find((button) => button.textContent === label);
const search = (words: string) => {
  const box = root.querySelector<HTMLInputElement>('[aria-label="Find in the menu"]')!;
  box.value = words;
  box.dispatchEvent(new Event("input"));
};
const fold = (label: string, isOpen: boolean) => {
  branch(label)!.open = isOpen;
  branch(label)!.dispatchEvent(new Event("toggle"));
};
const press = (element: Element, key: string) => element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

describe("the menu on the left", () => {
  it("starts with only its first group open", async () => {
    await open(null);
    expect([branch("Music")?.open, branch("Things")?.open]).toEqual([true, false]);
    expect(line("Members side by side")?.getAttribute("aria-current")).toBe("page");
  });

  it("opens the branches that lead to a place gone to from elsewhere, and marks its line", async () => {
    await open(null);
    app.go({ kind: "record", collection: "instruments", id: "lute" });
    expect([branch("Things")?.open, branch("Free")?.open, branch("Priced")?.open]).toEqual([true, true, false]);
    expect(root.querySelector(".menu [aria-current]")?.textContent).toBe("Lute");
  });

  it("keeps a branch shut that was left shut, through edits", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    fold("Music", false);
    workspace.edit("bands", "loud", ["motto"], "Hush");
    expect(branch("Music")?.open).toBe(false);
    expect(branch("Music")?.querySelector("summary .unsaved-dot")).not.toBeNull();
    expect(branch("Things")?.querySelector("summary .unsaved-dot")).toBeNull();
  });

  it("finds a line by its name, open to it whatever is shut, and gives the menu back as it was after", async () => {
    await open(null);
    search("lut");
    expect([branch("Things")?.open, branch("Free")?.open]).toEqual([true, true]);
    expect(line("Lute")).toBeDefined();
    expect(line("Drum")).toBeUndefined();
    search("tuba");
    expect(root.querySelector(".menu button")).toBeNull();
    press(root.querySelector('[aria-label="Find in the menu"]')!, "Escape");
    expect(branch("Things")?.open).toBe(false);
    expect(line("The Loud")).toBeDefined();
  });

  it("adds a record where it is listed, with what tells it apart there", async () => {
    await open(null);
    line("New priced instrument")!.click();
    const box = root.querySelector<HTMLInputElement>('[aria-label="Name of the new priced instrument"]')!;
    expect(document.activeElement).toBe(box);
    box.value = "Fiddle";
    press(box, "Enter");
    expect(place).toEqual({ kind: "record", collection: "instruments", id: "fiddle" });
    expect(workspace.record("instruments", "fiddle")?.["price"]).toEqual({ coins: 2 });
    expect([...branch("Priced")!.querySelectorAll(".link:not(.add)")].map((leaf) => leaf.textContent)).toEqual(["Fiddle"]);
    line("New free instrument")!.click();
    press(root.querySelector('[aria-label="Name of the new free instrument"]')!, "Escape");
    expect(root.querySelector(".menu .adder")).toBeNull();
    expect(line("New free instrument")).toBeDefined();
  });
});
