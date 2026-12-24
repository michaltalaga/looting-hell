// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getAt } from "../../../admin/editor/paths.ts";
import { EditorApp, placeFromHash, placeToHash } from "../../../admin/editor/view/editorApp.ts";
import type { Place, PlaceKeeper } from "../../../admin/editor/view/editorApp.ts";
import { hashPlaces } from "../../../admin/editor/view/hashPlaces.ts";
import { idOf, textOf } from "../../../admin/editor/json.ts";
import type { Json } from "../../../admin/editor/json.ts";
import { DRAFTS_TASK } from "../../../admin/editor/drafts.ts";
import type { Drafts } from "../../../admin/editor/drafts.ts";
import { MAKE_TASK } from "../../../admin/editor/jobs.ts";
import type { JobSummary, Jobs } from "../../../admin/editor/jobs.ts";
import type { MadeFiles, MakeResult } from "../../../admin/editor/madeFiles.ts";
import type { RecordPanel } from "../../../admin/editor/schema.ts";
import type { SourceFiles } from "../../../admin/editor/sourceFiles.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { BANDS_CONTENT, MemoryStore, bandsData, loadedWorkspace } from "./support.ts";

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
  // A field of several controls, such as chips, is titled rather than labelled.
  const field = [...within.querySelectorAll("label, .chips-field")].find((candidate) => candidate.querySelector(".label")?.textContent === label);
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
  select.dispatchEvent(new Event("change", { bubbles: true }));
};
const click = (element: Element) => (element as HTMLElement).click();
const buttonNamed = (name: string, within: ParentNode = root) => {
  const found = [...within.querySelectorAll("button")].find((candidate) => candidate.textContent === name || candidate.getAttribute("aria-label") === name);
  if (!found) throw new Error(`No button ${name}`);
  return found;
};
/** The box a heading's Rename turns into, for the page's record or an item inside it. */
const nameBox = (within: ParentNode = root) => {
  click(buttonNamed("Rename", within));
  return within.querySelector<HTMLInputElement>('.renaming [aria-label="Name"]')!;
};
const press = (element: Element, key: string) => element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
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

  it("renames a record at its heading, letter by letter, and lets go of the box once done", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    const box = nameBox(q(".heading"));
    expect(box.value).toBe("The Loud");
    type(box, "The Louder");
    expect(q(".view-title").textContent).toBe("The Louder");
    expect(loud()?.["name"]).toBe("The Louder");
    press(box, "Enter");
    expect(root.querySelector(".renaming")).toBeNull();
    expect(q(".view-title").textContent).toBe("The Louder");
  });

  it("brings the old name back on Escape, and when the box is left empty", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    const box = nameBox(q(".heading"));
    type(box, "Oops");
    press(box, "Escape");
    expect(loud()?.["name"]).toBe("The Loud");
    expect(q(".view-title").textContent).toBe("The Loud");
    const again = nameBox(q(".heading"));
    type(again, "");
    again.dispatchEvent(new Event("blur"));
    expect(loud()?.["name"]).toBe("The Loud");
    expect(root.querySelector(".renaming")).toBeNull();
  });

  it("edits a record's fields, and names it only in its heading", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    expect([...root.querySelectorAll(".record-fields > label .label")].map((label) => label.textContent)).not.toContain("Name");
    expect(fieldNamed("Id").disabled).toBe(true);
    pick(fieldNamed<HTMLSelectElement>("Signature instrument"), "lute");
    expect(loud()?.["signature"]).toBe("lute");
  });

  it("offers only the records a reference's filter lets through, its fixed values, and none", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    const opener = fieldNamed<HTMLSelectElement>("Opening sound");
    expect([...opener.options].map((option) => option.textContent)).toEqual(["Silence", "Voice alone", "Harp", "Lute"]);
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
    type(nameBox(dee), "Deedee");
    expect(q('[data-item="dee"] h4').textContent).toBe("Deedee");
    type(fieldNamed("Per gig", dee), "30");
    expect(getAt(loud(), ["members", 2, "pay", "gig"])).toBe(30);
    type(fieldNamed("Tip", dee), "1.3");
    expect(getAt(loud(), ["members", 2, "pay", "tip"])).toBe(1.25);
    type(fieldNamed("Tip", dee), "0.7");
    expect(getAt(loud(), ["members", 2, "pay", "tip"])).toBe(0.75);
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

  it("adds colours to a list, changes one and takes one out", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    click(buttonNamed("+", labelNamed("Stage lights")));
    click(buttonNamed("+", labelNamed("Stage lights")));
    expect(loud()?.["lights"]).toHaveLength(2);
    const second = byLabel("Stage lights 2");
    second.value = "#ff0000";
    second.dispatchEvent(new Event("input"));
    expect(loud()?.["lights"]).toEqual([expect.any(String), "#ff0000"]);
    click(buttonNamed("×", labelNamed("Stage lights")));
    expect(loud()?.["lights"]).toEqual(["#ff0000"]);
  });

  it("adds a record from the list where the collection allows it", async () => {
    await open(null);
    expect([...root.querySelectorAll(".menu .add")].map((line) => line.textContent)).toEqual(["New instrument"]);
    expect(root.querySelector(".menu .adder")).toBeNull();
    click(buttonNamed("New instrument"));
    type(byLabel("Name of the new instrument"), "Fiddle");
    byLabel("Name of the new instrument").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(place).toEqual({ kind: "record", collection: "instruments", id: "fiddle" });
    expect(q(".view-title").textContent).toBe("Fiddle");
  });

  it("shows the game's problems and won't save until they are fixed", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" }, (content) => ((content.get("bands") as { name: string }[]).some((band) => band.name === "") ? ["a band needs a name"] : []));
    expect(q('[data-testid="problems"]').hidden).toBe(true);
    type(nameBox(q(".heading")), "");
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

  it("offers to discard only while something is unsaved, shows what was saved again, and can take that back until the next edit", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    const offered = (name: string) => [...q(".bar").querySelectorAll("button")].some((button) => button.textContent === name);
    expect(offered("Discard")).toBe(false);
    type(fieldNamed("Motto"), "Loudest");
    click(buttonNamed("Discard"));
    expect(fieldNamed("Motto").value).toBe("Louder");
    expect(q('[data-testid="unsaved"]').textContent).toBe("All saved");
    expect([offered("Discard"), buttonNamed("Save").disabled]).toEqual([false, true]);
    click(buttonNamed("Undo discard"));
    expect(fieldNamed("Motto").value).toBe("Loudest");
    expect(offered("Undo discard")).toBe(false);
    click(buttonNamed("Discard"));
    type(fieldNamed("Motto"), "Quite loud");
    expect(offered("Undo discard")).toBe(false);
  });

  it("goes to the first page when the record shown was added and is discarded", async () => {
    await open({ kind: "record", collection: "bands", id: "loud" });
    app.go({ kind: "record", collection: "instruments", id: idOf(workspace.add("instruments", "Fiddle")) });
    click(buttonNamed("Discard"));
    expect(place).toEqual({ kind: "comparison", id: "members" });
    expect(root.querySelector("tbody tr")).not.toBeNull();
  });

  it("says so when the record asked for isn't there", async () => {
    await open({ kind: "record", collection: "bands", id: "gone" });
    expect(root.querySelector("[data-record]")).toBeNull();
    app.go({ kind: "comparison", id: "nothing" });
    expect(root.querySelector("table")).toBeNull();
  });

  it("links to the tool's other pages from the bar, and shows no links where there are none", async () => {
    await open(null);
    expect(root.querySelector(".bar nav")).toBeNull();
    unmount();
    app = new EditorApp(workspace, places, { links: [{ label: "Gallery", href: "/gallery.html" }] });
    unmount = app.mount(root);
    const links = [...root.querySelectorAll<HTMLAnchorElement>(".bar nav a")];
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([["Gallery", "/gallery.html"]]);
  });
});

function asNames(value: unknown): unknown[] {
  return (value as { name: string }[]).map((item) => item.name);
}

/** Made files kept in memory: a make says one line, then succeeds or fails as told. */
class MemoryMadeFiles implements MadeFiles {
  readonly made = new Map<string, Map<string, Json>>();
  failWith: string | null = null;
  release: () => void = () => undefined;

  madeFrom(collectionId: string): Promise<ReadonlyMap<string, Json>> {
    return Promise.resolve(new Map(this.made.get(collectionId)));
  }

  async make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult> {
    onLine("tuning");
    onJob?.(recordId);
    await new Promise<void>((resolve) => (this.release = resolve));
    if (this.failWith) return { failed: this.failWith };
    this.made.set(collectionId, new Map([...(this.made.get(collectionId) ?? []), [recordId, from]]));
    return { made: true };
  }

  fileUrl(collectionId: string, recordId: string): string {
    return `/files/${collectionId}/${recordId}`;
  }
}

describe("files made from records", () => {
  let made: MemoryMadeFiles;

  async function openWithMade(at: Place): Promise<void> {
    place = at;
    made = new MemoryMadeFiles();
    ({ workspace, store } = await loadedWorkspace());
    app = new EditorApp(workspace, places, { made });
    unmount = app.mount(root);
    await app.readMadeFiles();
  }

  const state = () => q("[data-state]").getAttribute("data-state");
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  it("makes a record's file from what it gives now, showing the tool's lines, and knows when an edit outdates it", async () => {
    await openWithMade({ kind: "record", collection: "instruments", id: "drum" });
    expect(state()).toBe("none");
    click(buttonNamed("Generate sound sample"));
    expect(q('[data-testid="made-line"]').textContent).toBe("tuning");
    expect(buttonNamed("Generate sound sample").disabled).toBe(true);
    made.release();
    await settle();
    expect(made.made.get("instruments")?.get("drum")).toEqual({ name: "Drum" });
    expect(state()).toBe("current");
    type(nameBox(q(".heading")), "Big drum");
    expect(state()).toBe("outdated");
  });

  it("says why a record's file can't be made here, and offers no button for it", async () => {
    await openWithMade({ kind: "record", collection: "instruments", id: "harp" });
    expect(state()).toBe("cannot");
    expect(q(".made-state").textContent).toContain("Harps are recorded elsewhere");
    expect(() => buttonNamed("Generate sound sample")).toThrow();
    await app.make("instruments", "harp");
    expect(made.made.size).toBe(0);
  });

  it("says why a make failed", async () => {
    await openWithMade({ kind: "record", collection: "instruments", id: "drum" });
    made.failWith = "out of tune";
    const making = app.make("instruments", "drum");
    made.release();
    await making;
    expect(q('[data-testid="made-line"]').textContent).toContain("out of tune");
    expect(state()).toBe("none");
  });

  it("shows no bar where records have no made file", async () => {
    await openWithMade({ kind: "record", collection: "bands", id: "loud" });
    expect(root.querySelector('[data-testid="made"]')).toBeNull();
  });
});

describe("fields shown by another, and files", () => {
  /** Files kept in memory: each added one is named after the file, or refused when told to. */
  class MemorySourceFiles implements SourceFiles {
    refuse: string | null = null;
    added: string[] = [];

    add(collectionId: string, recordId: string, _file: Blob, name: string): Promise<string> {
      if (this.refuse) return Promise.reject(new Error(this.refuse));
      const path = `${collectionId}/${recordId}/${name.toLowerCase()}`;
      this.added.push(path);
      return Promise.resolve(path);
    }

    url(path: string): string {
      return `/sources/${path}`;
    }
  }

  let files: MemorySourceFiles;

  async function openWithFiles(at: Place): Promise<void> {
    place = at;
    files = new MemorySourceFiles();
    ({ workspace, store } = await loadedWorkspace());
    app = new EditorApp(workspace, places, { files });
    unmount = app.mount(root);
  }

  const shownLabels = () => [...root.querySelectorAll(".record-fields .label")].map((label) => label.textContent);
  const choose = (label: string, name: string) => {
    const picker = byLabel(`Choose the ${label} file`);
    Object.defineProperty(picker, "files", { value: [new File(["sound"], name)], configurable: true });
    picker.dispatchEvent(new Event("change"));
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  it("shows a field only while the field it depends on holds one of its values, and keeps its value while hidden", async () => {
    await openWithFiles({ kind: "record", collection: "instruments", id: "drum" });
    expect(shownLabels()).toEqual(["Id", "Source"]);
    pick(fieldNamed<HTMLSelectElement>("Source"), "recorded");
    expect(shownLabels()).toEqual(["Id", "Source", "Recording"]);
    choose("recording", "Take.wav");
    await settle();
    pick(fieldNamed<HTMLSelectElement>("Source"), "bought");
    expect(shownLabels()).toEqual(["Id", "Source", "Photo"]);
    expect(workspace.record("instruments", "drum")?.["recording"]).toBe("instruments/drum/take.wav");
  });

  it("keeps a file chosen from the computer, shows its name or its picture, and clears it", async () => {
    await openWithFiles({ kind: "record", collection: "instruments", id: "drum" });
    pick(fieldNamed<HTMLSelectElement>("Source"), "bought");
    expect(q('[data-testid="file-photo"]').textContent).toBe("None");
    choose("photo", "Drum.png");
    await settle();
    expect(files.added).toEqual(["instruments/drum/drum.png"]);
    expect(q('[data-testid="file-photo"]').textContent).toBe("drum.png");
    expect(q<HTMLImageElement>(".file-picture").getAttribute("src")).toBe("/sources/instruments/drum/drum.png");
    click(byLabel<HTMLButtonElement>("Remove the photo file"));
    expect(workspace.record("instruments", "drum")?.["photo"]).toBeNull();
    expect(q('[data-testid="file-photo"]').textContent).toBe("None");
  });

  it("says why a file wasn't kept, and offers no picker without a place to keep files", async () => {
    await openWithFiles({ kind: "record", collection: "instruments", id: "drum" });
    pick(fieldNamed<HTMLSelectElement>("Source"), "recorded");
    files.refuse = "too loud";
    choose("recording", "Take.wav");
    await settle();
    expect(q(".file-status").textContent).toContain("too loud");
    expect(workspace.record("instruments", "drum")?.["recording"]).toBeUndefined();
    unmount();
    place = { kind: "record", collection: "instruments", id: "drum" };
    app = new EditorApp(workspace, places);
    unmount = app.mount(root);
    expect(byLabel("Choose the recording file").disabled).toBe(true);
  });
});

describe("jobs on the server", () => {
  /** The server's jobs, as a test sets them. */
  class FakeJobs implements Jobs {
    jobs: JobSummary[] = [];

    list(): Promise<readonly JobSummary[]> {
      return Promise.resolve(this.jobs);
    }
  }

  const job = (recordId: string, state: JobSummary["state"], line: string, task = MAKE_TASK): JobSummary => ({ id: recordId, collection: "instruments", recordId, task, state, said: 1, lines: [line], error: state === "failed" ? "broke" : null });
  let made: MemoryMadeFiles;
  let jobs: FakeJobs;

  async function openWithJobs(at: Place): Promise<void> {
    place = at;
    made = new MemoryMadeFiles();
    jobs = new FakeJobs();
    ({ workspace, store } = await loadedWorkspace());
    app = new EditorApp(workspace, places, { made, jobs });
    unmount = app.mount(root);
    await app.readMadeFiles();
  }

  const listed = () => [...root.querySelectorAll(".job")].map((item) => [item.getAttribute("data-state"), item.textContent]);

  it("draws the made bar again only when what it shows changes, so a click on it isn't lost", async () => {
    await openWithJobs({ kind: "record", collection: "instruments", id: "lute" });
    const button = buttonNamed("Generate sound sample");
    await app.readJobs();
    await app.readJobs();
    expect(buttonNamed("Generate sound sample")).toBe(button);
    jobs.jobs = [job("lute", "running", "tuning")];
    await app.readJobs();
    expect(q(".made").textContent).toContain("tuning");
  });

  it("lists the jobs at work and those that ended, and goes to a job's record", async () => {
    await openWithJobs({ kind: "record", collection: "instruments", id: "lute" });
    await app.readJobs();
    expect(q('[data-testid="jobs"]').hidden).toBe(true);
    jobs.jobs = [job("old", "done", "x")];
    await app.readJobs();
    expect(q('[data-testid="jobs"]').hidden).toBe(true);
    jobs.jobs = [job("drum", "running", "tuning"), job("lute", "running", "x"), job("gone", "running", "x", "drafts")];
    await app.readJobs();
    jobs.jobs = [job("drum", "running", "tuning"), job("lute", "failed", "x"), job("gone", "done", "x", "drafts")];
    await app.readJobs();
    expect(listed()).toEqual([
      ["running", "Drum: sound sampletuning"],
      ["failed", "Lute: sound sampleFailed: broke"],
      ["done", "gone: photosDone."],
    ]);
    click(buttonNamed("Drum: sound sample"));
    expect(place).toEqual({ kind: "record", collection: "instruments", id: "drum" });
  });

  it("shows a make started elsewhere on its record's page, and takes in the file when it ends", async () => {
    await openWithJobs({ kind: "record", collection: "instruments", id: "drum" });
    jobs.jobs = [job("drum", "running", "tuning")];
    await app.readJobs();
    expect(q('[data-testid="made-line"]').textContent).toBe("tuning");
    expect(buttonNamed("Generate sound sample").disabled).toBe(true);
    made.made.set("instruments", new Map([["drum", { name: "Drum" }]]));
    jobs.jobs = [job("drum", "done", "tuned")];
    await app.readJobs();
    expect(q(".made-state").getAttribute("data-state")).toBe("current");
    expect(buttonNamed("Generate sound sample").disabled).toBe(false);
  });

  it("lists a job it started, though it ended before the server was next asked", async () => {
    await openWithJobs({ kind: "record", collection: "instruments", id: "drum" });
    const drum = app.make("instruments", "drum");
    jobs.jobs = [job("drum", "done", "tuned")];
    made.release();
    await drum;
    expect(listed()).toEqual([["done", "Drum: sound sampleDone."]]);
  });

  it("makes one record's file while another's is being made", async () => {
    await openWithJobs({ kind: "record", collection: "instruments", id: "drum" });
    const drum = app.make("instruments", "drum");
    app.go({ kind: "record", collection: "instruments", id: "lute" });
    expect(buttonNamed("Generate sound sample").disabled).toBe(false);
    made.release();
    await drum;
  });
});

describe("panels beside a record", () => {
  /** A panel that counts its mounts and the changes it hears, and shows the made file it would draw. */
  function countingPanel() {
    const seen = { mounts: 0, stops: 0, changes: 0, url: null as string | null, name: "" };
    const panel: RecordPanel = {
      collection: "instruments",
      mount(host, view) {
        seen.mounts += 1;
        const draw = () => {
          seen.url = view.madeFileUrl("instruments", view.recordId);
          seen.name = textOf(view.content().get("instruments")?.find((record) => record["id"] === view.recordId)?.["name"]);
          host.textContent = seen.name;
        };
        draw();
        const stop = view.onChange(() => {
          seen.changes += 1;
          draw();
        });
        return () => {
          seen.stops += 1;
          stop();
        };
      },
    };
    return { panel, seen };
  }

  async function openWithPanel(at: Place, panel: RecordPanel, made: MadeFiles | null = null): Promise<void> {
    place = at;
    store = new MemoryStore(bandsData());
    workspace = new Workspace({ ...BANDS_CONTENT(), panels: [panel] }, store);
    await workspace.load();
    app = new EditorApp(workspace, places, { made });
    unmount = app.mount(root);
  }

  it("draws a panel beside its collection's records, kept through redraws and edits, and stopped on leaving", async () => {
    const { panel, seen } = countingPanel();
    await openWithPanel({ kind: "record", collection: "instruments", id: "drum" }, panel);
    expect(q('[data-testid="panel"]').textContent).toBe("Drum");
    type(nameBox(q(".heading")), "Snare");
    expect(q('[data-testid="panel"]').textContent).toBe("Snare");
    app.go({ kind: "record", collection: "instruments", id: "drum" });
    expect(seen.mounts).toBe(1);
    app.go({ kind: "record", collection: "instruments", id: "lute" });
    expect(seen).toMatchObject({ mounts: 2, stops: 1, name: "Lute" });
    app.go({ kind: "comparison", id: "members" });
    expect(seen.stops).toBe(2);
    expect(root.querySelector('[data-testid="panel"]')).toBeNull();
    app.go({ kind: "record", collection: "bands", id: "loud" });
    expect(root.querySelector('[data-testid="panel"]')).toBeNull();
  });

  it("gives the panel the made file's address once there is one, new each time it is made again", async () => {
    const { panel, seen } = countingPanel();
    const made = new MemoryMadeFiles();
    await openWithPanel({ kind: "record", collection: "instruments", id: "drum" }, panel, made);
    expect(seen.url).toBeNull();
    for (const _ of [1, 2]) {
      const making = app.make("instruments", "drum");
      made.release();
      await making;
    }
    expect(seen.url).toBe("/files/instruments/drum?v=2");
    unmount();
    unmount = () => undefined;
    expect(seen.stops).toBe(1);
  });

  it("draws a panel that asks for a section of its own there, folded, only while it is open", async () => {
    const { panel, seen } = countingPanel();
    await openWithPanel({ kind: "record", collection: "instruments", id: "drum" }, { ...panel, section: "All in 3D" });
    const drawn = q("[data-panel-section='All in 3D']");
    const fold = () => q("[data-panel-section='All in 3D']").closest("details")!;
    const turn = (isOpen: boolean) => {
      fold().open = isOpen;
      fold().dispatchEvent(new Event("toggle"));
    };
    expect(root.querySelector('[data-testid="panel"]')).toBeNull();
    expect(fold().open).toBe(false);
    expect(seen.mounts).toBe(0);
    turn(true);
    expect(seen.mounts).toBe(1);
    expect(drawn.textContent).toBe("Drum");
    type(nameBox(q(".heading")), "Snare");
    expect(q("[data-panel-section='All in 3D']")).toBe(drawn);
    expect(seen).toMatchObject({ mounts: 1, stops: 0 });
    turn(false);
    expect(seen.stops).toBe(1);
    turn(true);
    app.go({ kind: "record", collection: "instruments", id: "lute" });
    expect(seen).toMatchObject({ mounts: 3, stops: 2 });
    expect(fold().open).toBe(true);
    expect(seen.name).toBe("Lute");
  });

  it("gives no made file's address without a server that makes them", async () => {
    const { panel, seen } = countingPanel();
    await openWithPanel({ kind: "record", collection: "instruments", id: "drum" }, panel);
    await app.readMadeFiles();
    await app.make("instruments", "drum");
    expect(seen.url).toBeNull();
  });
});

describe("a record's drafts", () => {
  /** Drafts kept in memory: each make adds two, newest first; a keep names the kept file after the draft. */
  class MemoryDrafts implements Drafts {
    readonly lists = new Map<string, string[]>();
    readonly asked: Json[] = [];
    failing: string | null = null;
    refuse: string | null = null;
    private batches = 0;

    list(collectionId: string, recordId: string): Promise<readonly string[]> {
      return Promise.resolve(this.lists.get(`${collectionId}/${recordId}`) ?? []);
    }

    make(collectionId: string, recordId: string, from: Json, onLine: (line: string) => void): Promise<MakeResult> {
      this.asked.push(from);
      onLine("painting");
      if (this.failing) return Promise.resolve({ failed: this.failing });
      this.batches += 1;
      const key = `${collectionId}/${recordId}`;
      this.lists.set(key, [`b${this.batches}/1.png`, `b${this.batches}/2.png`, ...(this.lists.get(key) ?? [])]);
      return Promise.resolve({ made: true });
    }

    url(collectionId: string, recordId: string, draft: string): string {
      return `/drafts/${collectionId}/${recordId}/${draft}`;
    }

    keep(collectionId: string, recordId: string, draft: string): Promise<string> {
      return this.refuse ? Promise.reject(new Error(this.refuse)) : Promise.resolve(`${collectionId}/${recordId}/kept-${draft.replace("/", "-")}`);
    }
  }

  class FakeJobs implements Jobs {
    jobs: JobSummary[] = [];

    list(): Promise<readonly JobSummary[]> {
      return Promise.resolve(this.jobs);
    }
  }

  let drafts: MemoryDrafts;
  let jobs: FakeJobs;
  const settle = () => new Promise((resolve) => setTimeout(resolve));
  const shown = () => [...root.querySelectorAll<HTMLImageElement>(".draft img")].map((image) => image.getAttribute("src"));
  const line = () => q('[data-testid="drafts-line"]').textContent;

  async function openWithDrafts(id: string, source: string | null): Promise<void> {
    place = { kind: "record", collection: "instruments", id };
    drafts = new MemoryDrafts();
    jobs = new FakeJobs();
    ({ workspace, store } = await loadedWorkspace());
    if (source) workspace.edit("instruments", id, ["source"], source);
    app = new EditorApp(workspace, places, { drafts, jobs });
    unmount = app.mount(root);
    await settle();
  }

  it("shows a record's drafts while the field they go into is shown, makes more, and keeps one there", async () => {
    await openWithDrafts("drum", null);
    expect(root.querySelector('[data-testid="drafts"]')).toBeNull();
    pick(fieldNamed<HTMLSelectElement>("Source"), "bought");
    await settle();
    expect(shown()).toEqual([]);
    click(buttonNamed("Make photos"));
    await settle();
    expect(drafts.asked).toEqual([{ name: "Drum" }]);
    expect(shown()).toEqual(["/drafts/instruments/drum/b1/1.png", "/drafts/instruments/drum/b1/2.png"]);
    click(byLabel<HTMLButtonElement>("Use draft 2"));
    await settle();
    expect(workspace.record("instruments", "drum")?.["photo"]).toBe("instruments/drum/kept-b1-2.png");
    expect(q('[data-testid="file-photo"]').textContent).toBe("kept-b1-2.png");
  });

  it("can't make drafts the record can't give, and says why a make or a keep failed", async () => {
    await openWithDrafts("harp", "bought");
    expect(buttonNamed("Make photos").disabled).toBe(true);
    expect(line()).toBe("Harps are never photographed");
    await openWithDrafts("lute", "bought");
    drafts.failing = "no machine is on";
    click(buttonNamed("Make photos"));
    await settle();
    expect(line()).toContain("no machine is on");
    expect(buttonNamed("Make photos").disabled).toBe(false);
    drafts.failing = null;
    click(buttonNamed("Make photos"));
    await settle();
    drafts.refuse = "disk full";
    click(byLabel<HTMLButtonElement>("Use draft 1"));
    await settle();
    expect(line()).toContain("disk full");
    expect(workspace.record("instruments", "lute")?.["photo"]).toBeUndefined();
  });

  it("follows drafts being made by a job it didn't start, and lists them when it ends", async () => {
    await openWithDrafts("drum", "bought");
    const job = (state: JobSummary["state"]): JobSummary => ({ id: "j1", collection: "instruments", recordId: "drum", task: DRAFTS_TASK, state, said: 1, lines: ["painting 2 of 4"], error: null });
    jobs.jobs = [job("running")];
    await app.readJobs();
    expect(buttonNamed("Make photos").disabled).toBe(true);
    expect(line()).toBe("painting 2 of 4");
    expect(buttonNamed("Drum: photos")).toBeTruthy();
    drafts.lists.set("instruments/drum", ["b9/1.png"]);
    jobs.jobs = [job("done")];
    await app.readJobs();
    expect(shown()).toEqual(["/drafts/instruments/drum/b9/1.png"]);
    expect(buttonNamed("Make photos").disabled).toBe(false);
  });
});
