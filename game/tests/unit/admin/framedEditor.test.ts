// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AfterSave } from "../../../admin/editor/afterSave.ts";
import { placeFromHash, placeToHash } from "../../../admin/editor/places.ts";
import type { Place, PlaceKeeper } from "../../../admin/editor/places.ts";
import type { EditorContent, RecordPanel } from "../../../admin/editor/schema.ts";
import { EditorApp } from "../../../admin/editor/view/editorApp.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { BANDS_CONTENT, MemoryStore, bandsData } from "./support.ts";

const ANN: Place = { kind: "record", collection: "bands", id: "loud", item: { list: "members", id: "ann" } };

/** What follows a save, held until let go. */
class HeldAfterSave implements AfterSave {
  runs = 0;
  private readonly waiting: ((failure: string | null) => void)[] = [];

  run(say: (line: string) => void): Promise<string | null> {
    this.runs += 1;
    say("Recording…");
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  /** Ends the first one still going: well, or with what couldn't be done. */
  async end(failure: string | null = null): Promise<void> {
    this.waiting.shift()?.(failure);
    await settle();
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

let root: HTMLElement;
let store: MemoryStore;
let afterSave: HeldAfterSave;
let closed: boolean[];
let unmount: () => void = () => undefined;

/** The editor on a page, over the game unless it is told to stand alone. */
async function open(at: Place, { isFramed = true, panels = [] }: { readonly isFramed?: boolean; readonly panels?: EditorContent["panels"] } = {}): Promise<void> {
  let place: Place | null = at;
  const places: PlaceKeeper = { get: () => place, set: (next) => (place = next) };
  store = new MemoryStore(bandsData());
  const workspace = new Workspace({ ...BANDS_CONTENT(), ...(panels ? { panels } : {}) }, store);
  await workspace.load();
  unmount = new EditorApp(workspace, places, { afterSave, frame: isFramed ? { close: (saved) => closed.push(saved) } : null, links: [{ label: "Gallery", href: "gallery.html" }] }).mount(root);
}

beforeEach(() => {
  root = document.createElement("div");
  document.body.append(root);
  afterSave = new HeldAfterSave();
  closed = [];
});
afterEach(() => {
  unmount();
  root.remove();
});

const button = (name: string) => [...root.querySelectorAll("button")].find((candidate) => candidate.textContent === name);
const status = () => root.querySelector('[data-testid="status"]')?.textContent ?? "";
const skill = () => [...root.querySelectorAll("label")].find((label) => label.querySelector(".label")?.textContent === "Skill")!.querySelector("input")!;
const setSkill = (value: number) => {
  skill().value = String(value);
  skill().dispatchEvent(new Event("input"));
  skill().dispatchEvent(new Event("change"));
};
const escape = (from: Element = root) => from.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
const save = async () => {
  button("Save")?.click();
  await settle();
};

describe("an item of a record's list on a page of its own", () => {
  it("has an address, which leads back to it", () => {
    for (const place of [ANN, { kind: "record", collection: "bands", id: "loud" } as const]) expect(placeFromHash(placeToHash(place))).toEqual(place);
  });

  it("shows and edits that item alone, with the panel that shows it beside it", async () => {
    const shown: string[] = [];
    const panel = (list: string): RecordPanel => ({ collection: "bands", label: list, edits: { list, group: "pay" }, mount: () => (shown.push(list), () => undefined) }) as unknown as RecordPanel;
    await open(ANN, { panels: [panel("members"), panel("lineup")] });
    expect(root.querySelector(".heading")?.textContent).toContain("Ann");
    expect(root.textContent).not.toContain("Motto");
    expect(shown).toEqual(["members"]);
    setSkill(9);
    await save();
    expect(store.saves).toHaveLength(1);
    const members = store.saves[0]?.record["members"] as { id: string; skill: number }[];
    expect(members.map(({ id, skill: level }) => [id, level])).toEqual([["ann", 9], ["bo", 3]]);
  });

  it("says so where there is no such item", async () => {
    await open({ ...ANN, item: { list: "members", id: "zoe" } } as Place);
    expect(root.querySelector(".heading")).toBeNull();
    expect(root.textContent).toContain("isn't there");
  });
});

describe("the editor over the game", () => {
  it("shows its page alone, with no menu nor ways elsewhere, and closes with nothing saved", async () => {
    await open(ANN);
    expect(root.querySelector("nav")).toBeNull();
    expect(root.querySelector("a")).toBeNull();
    button("Close")?.click();
    expect(closed).toEqual([false]);
  });

  it("closes by itself after a save, once what follows it is done", async () => {
    await open(ANN);
    setSkill(9);
    await save();
    expect(status()).toBe("Recording…");
    expect(closed).toEqual([]);
    await afterSave.end();
    expect(closed).toEqual([true]);
  });

  it("stays when what follows a save fails, saying why, and offers to try it again", async () => {
    await open(ANN);
    setSkill(9);
    await save();
    await afterSave.end("the tape broke");
    expect(status()).toContain("the tape broke");
    expect(closed).toEqual([]);
    button("Try again")?.click();
    await settle();
    expect(afterSave.runs).toBe(2);
    expect(store.saves).toHaveLength(1);
    await afterSave.end();
    expect(closed).toEqual([true]);
  });

  it("stays while there is more to save, or a later save's work to do", async () => {
    await open(ANN);
    setSkill(9);
    await save();
    setSkill(8);
    await afterSave.end();
    expect(closed).toEqual([]);
    await save();
    setSkill(7);
    await save();
    await afterSave.end("the tape broke");
    expect(status()).toBe("Recording…");
    expect(closed).toEqual([]);
    await afterSave.end();
    expect(closed).toEqual([true]);
  });

  it("closes on Escape, but not from a field nor with something unsaved, which only Cancel drops", async () => {
    await open(ANN);
    escape(skill());
    expect(closed).toEqual([]);
    setSkill(9);
    escape();
    expect(closed).toEqual([]);
    button("Cancel")?.click();
    expect(closed).toEqual([false]);
    expect(store.saves).toEqual([]);
    setSkill(7);
    escape();
    expect(closed).toEqual([false, false]);
  });
});

describe("the editor on its own", () => {
  it("does what follows a save too, and stays where it is", async () => {
    await open(ANN, { isFramed: false });
    expect(root.querySelector("nav")).not.toBeNull();
    setSkill(9);
    await save();
    await afterSave.end();
    expect(status()).toBe("Saved 1 file change.");
    escape();
    expect(root.querySelector(".heading")?.textContent).toContain("Ann");
    expect(closed).toEqual([]);
  });
});
