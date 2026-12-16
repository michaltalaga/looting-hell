// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getAt } from "../../../admin/editor/paths.ts";
import { EditorApp, placeFromHash, placeToHash } from "../../../admin/editor/view/editorApp.ts";
import type { Place, PlaceKeeper } from "../../../admin/editor/view/editorApp.ts";
import { hashPlaces } from "../../../admin/editor/view/hashPlaces.ts";
import type { Workspace } from "../../../admin/editor/workspace.ts";
import { MemoryStore, bandsData, loadedWorkspace } from "./support.ts";

let root: HTMLElement;
let workspace: Workspace;
let store: MemoryStore;
let app: EditorApp;
let unmount: () => void;
let place: Place | null;

const places: PlaceKeeper = { get: () => place, set: (next) => (place = next) };

async function open(at: Place | null, problems: (content: Map<string, unknown>) => string[] = () => []): Promise<void> {
  place = at;
  ({ workspace, store } = await loadedWorkspace({ problems: (content) => problems(new Map(content)) }, new MemoryStore(bandsData())));
  app = new EditorApp(workspace, places);
  unmount = app.mount(root);
}

beforeEach(() => {
  unmount = () => undefined;
  root = document.createElement("div");
  document.body.append(root);
});

afterEach(() => {
  unmount();
  root.remove();
});

const q = <E extends Element = HTMLElement>(selector: string) => {
  const found = root.querySelector<E>(selector);
  if (!found) throw new Error(`Nothing matches ${selector}`);
  return found;
};
const byLabel = <E extends HTMLElement = HTMLInputElement>(label: string) => q<E>(`[aria-label="${label}"]`);
const labelNamed = (label: string, within: ParentNode = root) => {
  const field = [...within.querySelectorAll("label")].find((candidate) => candidate.querySelector(".label")?.textContent === label);
  if (!field) throw new Error(`No field ${label}`);
  return field;
};
const fieldNamed = <E extends HTMLElement = HTMLInputElement>(label: string, within: ParentNode = root) => {
  const input = labelNamed(label, within).querySelector<E>("input, textarea, select");
  if (!input) throw new Error(`No field ${label}`);
  return input;
};
const type = (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event("input"));
  input.dispatchEvent(new Event("change"));
};
const pick = (select: HTMLSelectElement, value: string) => {
  select.value = value;
  select.dispatchEvent(new Event("change"));
};
const click = (element: Element) => (element as HTMLElement).click();
const buttonNamed = (name: string, within: ParentNode = root) => {
  const found = [...within.querySelectorAll("button")].find((candidate) => candidate.textContent === name || candidate.getAttribute("aria-label") === name);
  if (!found) throw new Error(`No button ${name}`);
  return found;
};
const loud = () => workspace.record("bands", "loud");

describe("places", () => {
  it("go to the address and back", () => {
    for (const at of [{ kind: "record", collection: "bands", id: "loud" }, { kind: "comparison", id: "members" }] as const) expect(placeFromHash(placeToHash(at))).toEqual(at);
    expect(placeFromHash("#nowhere")).toBeNull();
    expect(placeFromHash("")).toBeNull();
  });

  it("are kept in the browser's address", () => {
    const keeper = hashPlaces(window);
    keeper.set({ kind: "comparison", id: "members" });
    expect(window.location.hash).toBe("#compare/members");
    expect(keeper.get()).toEqual({ kind: "comparison", id: "members" });
  });
});

describe("the editor page", () => {
  it("opens on the first comparison, with every item of every record in it", async () => {
    await open(null);
    expect([...root.querySelectorAll("tbody tr")].map((row) => row.getAttribute("data-row"))).toEqual(["loud/ann", "loud/bo", "quiet/cy"]);
    expect(q('[data-testid="unsaved"]').textContent).toBe("All saved");
    expect(buttonNamed("Save").disabled).toBe(true);
  });

  it("edits a number in the table, counts it as unsaved, and saves it", async () => {
    await open({ kind: "comparison", id: "members" });
    type(byLabel("Skill of Bo"), "8");
    expect(getAt(loud(), ["members", 1, "skill"])).toBe(8);
    expect(q('[data-testid="unsaved"]').textContent).toBe("1 unsaved change");
    click(buttonNamed("Save"));
    await new Promise((resolve) => setTimeout(resolve));
    expect(store.saves).toHaveLength(1);
    expect(q('[data-testid="unsaved"]').textContent).toBe("All saved");
    expect(q('[data-testid="status"]').textContent).not.toBe("");
  });

  it("saves with Ctrl+S", async () => {
    await open({ kind: "comparison", id: "members" });
    type(byLabel("Name of Ann"), "Annie");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true }));
    await new Promise((resolve) => setTimeout(resolve));
    expect(store.saves).toHaveLength(1);
  });

  it("keeps numbers inside their limits and ignores what isn't one", async () => {
    await open({ kind: "comparison", id: "members" });
    const skill = byLabel("Skill of Ann");
    type(skill, "99");
    expect(getAt(loud(), ["members", 0, "skill"])).toBe(10);
    expect(skill.value).toBe("10");
    type(skill, "");
    expect(getAt(loud(), ["members", 0, "skill"])).toBe(10);
  });

  it("sorts by a column, then the other way", async () => {
    await open({ kind: "comparison", id: "members" });
    click(buttonNamed("Skill"));
    expect([...root.querySelectorAll("tbody tr")].map((row) => row.getAttribute("data-row"))).toEqual(["loud/ann", "quiet/cy", "loud/bo"]);
    click(buttonNamed("Skill ▼"));
    expect(root.querySelector("tbody tr")?.getAttribute("data-row")).toBe("loud/bo");
    click(buttonNamed("Name"));
    expect(q("th[aria-sort]").getAttribute("aria-sort")).toBe("ascending");
  });

  it("toggles a yes-or-no value, and shows references by their names", async () => {
    await open({ kind: "comparison", id: "members" });
    const sings = byLabel("Sings of Bo");
    sings.checked = true;
    sings.dispatchEvent(new Event("change"));
    expect(getAt(loud(), ["members", 1, "sings"])).toBe(true);
    expect(q('[data-row="loud/ann"] [data-column="instruments"]').textContent).toBe("Drum");
  });

  it("picks one of a fixed set of values in the table", async () => {
    await open({ kind: "comparison", id: "members" });
    pick(byLabel<HTMLSelectElement>("Role of Bo"), "lead");
    expect(getAt(loud(), ["members", 1, "role"])).toBe("lead");
  });

  it("moves between records from the list, marking the ones with unsaved changes", async () => {
    await open(null);
    click(buttonNamed("The Quiet"));
    expect(place).toEqual({ kind: "record", collection: "bands", id: "quiet" });
    type(fieldNamed("Motto"), "Hush");
    expect(buttonNamed("The Quiet").className).toContain("unsaved-dot");
    expect(buttonNamed("The Loud").className).not.toContain("unsaved-dot");
  });

  it("edits a record's fields, and its heading follows its name", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    type(fieldNamed("Name"), "The Louder");
    expect(q(".view-title").textContent).toBe("The Louder");
    expect(loud()?.["name"]).toBe("The Louder");
    expect(fieldNamed("Id").disabled).toBe(true);
    pick(fieldNamed<HTMLSelectElement>("Signature instrument"), "lute");
    expect(loud()?.["signature"]).toBe("lute");
  });

  it("offers only the records a reference's filter lets through, its fixed values, and none", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    const opener = fieldNamed<HTMLSelectElement>("Opening sound");
    expect([...opener.options].map((option) => option.textContent)).toEqual(["Silence", "Voice alone", "Lute", "Harp"]);
    pick(opener, "voice");
    expect(loud()?.["opener"]).toBe("voice");
    pick(opener, "harp");
    expect(loud()?.["opener"]).toBe("harp");
    pick(opener, "");
    expect(loud()?.["opener"]).toBeNull();
    pick(fieldNamed<HTMLSelectElement>("Signature instrument"), "");
    expect(loud()?.["signature"]).toBe("");
  });

  it("picks colours, and turns an optional one off and on again", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    const bo = q('[data-item="bo"]');
    type(bo.querySelector<HTMLInputElement>('[aria-label="Hair"]')!, "#ffcc00");
    expect(getAt(loud(), ["members", 1, "hair"])).toBe("#ffcc00");
    const ann = q('[data-item="ann"]');
    const scarf = ann.querySelector<HTMLInputElement>('[aria-label="Scarf"]')!;
    const hasScarf = ann.querySelector<HTMLInputElement>('[aria-label="Has Scarf"]')!;
    expect(scarf.disabled).toBe(false);
    hasScarf.checked = false;
    hasScarf.dispatchEvent(new Event("change"));
    expect(getAt(loud(), ["members", 0, "scarf"])).toBeNull();
    expect(scarf.disabled).toBe(true);
    hasScarf.checked = true;
    hasScarf.dispatchEvent(new Event("change"));
    expect(getAt(loud(), ["members", 0, "scarf"])).toBe("#2244aa");
    const boScarf = bo.querySelector<HTMLInputElement>('[aria-label="Scarf"]')!;
    expect(boScarf.disabled).toBe(true);
    expect(boScarf.value).not.toBe("");
  });

  it("adds and removes references, kept as ids or as objects", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    pick(byLabel<HTMLSelectElement>("Add to Styles"), "folk");
    expect(loud()?.["styles"]).toEqual([{ id: "rock" }, { id: "folk" }]);
    click(buttonNamed("Remove Rock"));
    expect(loud()?.["styles"]).toEqual([{ id: "folk" }]);
    const bo = q('[data-item="bo"]');
    pick(fieldNamed<HTMLSelectElement>("Instruments", bo), "lute");
    expect(getAt(loud(), ["members", 1, "instruments"])).toEqual(["lute"]);
  });

  it("adds an item by name and removes one, and edits fields inside items and groups", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    type(byLabel("Name of the new member"), "Dee");
    click(buttonNamed("Add the new member"));
    expect(asNames(getAt(loud(), ["members"]))).toEqual(["Ann", "Bo", "Dee"]);
    const dee = q('[data-item="dee"]');
    type(fieldNamed("Name", dee), "Deedee");
    expect(q('[data-item="dee"] h4').textContent).toBe("Deedee");
    type(fieldNamed("Per gig", dee), "30");
    expect(getAt(loud(), ["members", 2, "pay", "gig"])).toBe(30);
    click(buttonNamed("Remove Ann"));
    expect(asNames(getAt(loud(), ["members"]))).toEqual(["Bo", "Deedee"]);
  });

  it("picks an item of the same record, and shows one that is gone", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    const slot = () => fieldNamed<HTMLSelectElement>("Member", q(".list:nth-of-type(2), [data-item='0']"));
    pick(slot(), "bo");
    expect(getAt(loud(), ["lineup", 0, "memberId"])).toBe("bo");
    click(buttonNamed("Remove Bo"));
    expect([...slot().options].map((option) => option.textContent)).toContain("bo (missing)");
  });

  it("adds words to a list and takes them out", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    const input = byLabel("New entry in Songs");
    input.value = "Rain";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(loud()?.["songs"]).toEqual(["Thunder", "Rain"]);
    click(buttonNamed("Remove Thunder"));
    expect(loud()?.["songs"]).toEqual(["Rain"]);
    click(buttonNamed("Add", labelNamed("Songs")));
    expect(loud()?.["songs"]).toEqual(["Rain"]);
  });

  it("adds a record from the list where the collection allows it", async () => {
    await open(null);
    expect(root.querySelector('[data-collection="bands"] .adder')).toBeNull();
    type(byLabel("Name of the new instrument"), "Fiddle");
    byLabel("Name of the new instrument").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(place).toEqual({ kind: "record", collection: "instruments", id: "fiddle" });
    expect(q(".view-title").textContent).toBe("Fiddle");
  });

  it("shows the game's problems and won't save until they are fixed", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" }, (content) => ((content.get("bands") as { name: string }[]).some((band) => band.name === "") ? ["a band needs a name"] : []));
    expect(q('[data-testid="problems"]').hidden).toBe(true);
    type(fieldNamed("Name"), "");
    expect(q('[data-testid="problems"]').hidden).toBe(false);
    expect(q('[data-testid="problems"] li').textContent).toBe("a band needs a name");
    expect(buttonNamed("Save").disabled).toBe(true);
    await app.save();
    expect(store.saves).toHaveLength(0);
    expect(q('[data-testid="status"]').textContent).not.toBe("");
  });

  it("says when a save failed, and keeps the change", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    type(fieldNamed("Motto"), "Loudest");
    store.failWith = "disk full";
    await app.save();
    expect(q('[data-testid="status"]').textContent).toContain("disk full");
    expect(workspace.unsavedCount()).toBe(1);
  });

  it("says so when the record asked for isn't there", async () => {
    await open({ kind: "record", collection: "bands", id: "gone" });
    expect(root.querySelector("[data-record]")).toBeNull();
    app.go({ kind: "comparison", id: "nothing" });
    expect(root.querySelector("table")).toBeNull();
  });
});

function asNames(value: unknown): unknown[] {
  return (value as { name: string }[]).map((item) => item.name);
}
