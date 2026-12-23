// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { PanelView, RecordPanel } from "../../../admin/editor/schema.ts";
import { BLANK_LOOK } from "../../../admin/lootingHell/looks/look.ts";
import { lootingHellPanels, stageViewer } from "../../../admin/lootingHell/looks/panels.ts";
import { tinyFigure, tinyPart } from "./stage/tinyModels.ts";

/** Longer than the panel waits after an edit before it draws again. */
const AFTER_EDITS = 1000;

const recruit = (name: string, look: JsonObject): JsonObject => ({ id: name.toLowerCase(), name, look: { ...BLANK_LOOK, ...look } });

/** The editor as a panel sees it: content that tests change, and the models made so far. */
class FakeView implements PanelView {
  readonly collection: string;
  readonly recordId: string;
  records = new Map<string, JsonObject[]>();
  made = new Set<string>();
  /** The cells grids made, as `grid/row/column`. */
  cells = new Set<string>();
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

let reads: string[] = [];
let host: HTMLElement;
let stop: (() => void) | null = null;

/** Models with a skeleton: bodies, and the wardrobe's pieces made for a build. */
const RIGGED = /^\/bodies\/|\/wardrobe\/(woman|man)\//;

const load = (url: string) => {
  reads.push(url);
  return Promise.resolve(RIGGED.test(url) ? tinyFigure() : tinyPart());
};

function mounted(view: FakeView): void {
  const panel: RecordPanel = lootingHellPanels(() => new NullEngine(), load).find((candidate) => candidate.collection === view.collection)!;
  host = document.createElement("div");
  document.body.append(host);
  stop = panel.mount(host, view);
}

const stage = () => host.querySelector(".stage")!;
const notes = () => [...host.querySelectorAll('[data-testid="panel-notes"] li')].map((note) => note.textContent);
const shown = () => vi.waitFor(() => expect(stage().getAttribute("data-state")).not.toBe("loading"));

afterEach(() => {
  stop?.();
  stop = null;
  host.remove();
  reads = [];
  vi.useRealTimers();
});

describe("the warband's lineup", () => {
  it("stands each fighter type that has a made body, and notes the rest", async () => {
    const view = new FakeView("warbands", "mob");
    view.records.set("warbands", [{ id: "mob", recruits: [recruit("Hag", { body: "crone", rightHand: "ladle" }), recruit("Brute", { body: "giant" }), recruit("Nobody", { body: "" })] }]);
    view.made = new Set(["bodies/crone", "parts/ladle"]);
    mounted(view);
    await shown();
    expect(stage().getAttribute("data-figures")).toBe("1");
    expect(reads).toEqual(["/bodies/crone.glb", "/parts/ladle.glb"]);
    expect(notes()).toHaveLength(2);
  });

  it("stands the fighter made for a fighter type, where one is, instead of its look", async () => {
    const view = new FakeView("warbands", "mob");
    view.records.set("warbands", [{ id: "mob", recruits: [recruit("Hag", { body: "crone" }), recruit("Brute", { body: "" })] }]);
    view.made = new Set(["bodies/crone"]);
    view.cells = new Set(["fighters/mob/brute"]);
    mounted(view);
    await shown();
    expect(stage().getAttribute("data-figures")).toBe("2");
    expect(reads).toEqual(["/bodies/crone.glb", "/bodies/fighters/mob/brute.glb"]);
    expect(notes()).toEqual([]);
  });

  it("puts its look's parts in a made fighter's hands, but nothing on its head, which the fighter has made in", async () => {
    const view = new FakeView("warbands", "mob");
    view.records.set("warbands", [{ id: "mob", recruits: [recruit("Brute", { body: "", rightHand: "ladle", hat: "coif" })] }]);
    view.made = new Set(["parts/ladle", "parts/coif"]);
    view.cells = new Set(["fighters/mob/brute"]);
    mounted(view);
    await shown();
    expect(reads).toEqual(["/bodies/fighters/mob/brute.glb", "/parts/ladle.glb"]);
  });

  it("is shown in a section of its own on the warband's page", () => {
    expect(lootingHellPanels(() => new NullEngine(), load).find((panel) => panel.collection === "warbands")?.section).toBeTruthy();
  });

  it("draws again after an edit, once the typing stops, and only when what it shows changed", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const view = new FakeView("warbands", "mob");
    const warband = (recruits: JsonObject[]) => view.records.set("warbands", [{ id: "mob", recruits }]);
    warband([recruit("Hag", { body: "crone" })]);
    view.made = new Set(["bodies/crone"]);
    mounted(view);
    warband([recruit("Hag", { body: "crone" }), recruit("Rioter", { body: "crone" })]);
    view.changed();
    view.changed();
    expect(notes()).toEqual([]);
    vi.advanceTimersByTime(AFTER_EDITS);
    vi.useRealTimers();
    await vi.waitFor(() => expect(stage().getAttribute("data-figures")).toBe("2"));
    const before = reads.length;
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    warband([recruit("Hag", { body: "crone" }), { ...recruit("Rioter", { body: "crone" }), cost: 5 }]);
    view.changed();
    vi.advanceTimersByTime(AFTER_EDITS);
    expect(reads.length).toBe(before);
  });

  it("stops listening and takes itself off the page when the record is left", () => {
    const view = new FakeView("warbands", "gone");
    mounted(view);
    expect(view.listening).toBe(1);
    stop!();
    stop = null;
    expect(view.listening).toBe(0);
    expect(host.children).toHaveLength(0);
  });
});

describe("the big 3D view of a made model", () => {
  it("shows the model asked for, reads it only once however often it is asked, and shows nothing when asked", async () => {
    host = document.createElement("div");
    document.body.append(host);
    const view = stageViewer(() => new NullEngine(), load)(host, new FakeView("warbands", "mob"));
    view.show({ url: "/bodies/fighter.glb", label: "Hag" });
    view.show({ url: "/bodies/fighter.glb", label: "Hag" });
    await shown();
    expect(stage().getAttribute("data-figures")).toBe("1");
    expect(reads).toEqual(["/bodies/fighter.glb"]);
    view.show(null);
    await vi.waitFor(() => expect(stage().getAttribute("data-figures")).toBe("0"));
    view.dispose();
    expect(host.children).toHaveLength(0);
  });

  it("puts its look's parts in the hands of a fighter made by the fighters' grid, but nothing on its head", async () => {
    host = document.createElement("div");
    document.body.append(host);
    const record = new FakeView("warbands", "mob");
    record.records.set("warbands", [{ id: "mob", recruits: [recruit("Brute", { body: "", rightHand: "ladle", hat: "coif", head: "skull" })] }]);
    record.made = new Set(["parts/ladle", "parts/coif", "parts/skull"]);
    const view = stageViewer(() => new NullEngine(), load)(host, record);
    view.show({ url: "/bodies/fighters/mob/brute.glb", label: "Brute", cell: { grid: "fighters", row: "mob", column: "brute" } });
    await shown();
    expect(reads).toEqual(["/bodies/fighters/mob/brute.glb", "/parts/ladle.glb"]);
    view.dispose();
  });
});

describe("a figure dressed from the wardrobe", () => {
  it("stands large beside its choices, in what it wears, and changes as they do", async () => {
    const view = new FakeView("figures", "meg");
    const meg = (clothes: JsonObject) => view.records.set("figures", [{ id: "meg", name: "Meg", body: { build: "woman" }, head: { head: "head-young", hair: "none" }, clothes, hands: { right: "ladle" } }]);
    meg({ main: "dress", feet: "none" });
    mounted(view);
    await shown();
    expect(lootingHellPanels(() => new NullEngine(), load).find((panel) => panel.collection === "figures")).toMatchObject({ large: true });
    expect(reads.map((url) => url.split("/").at(-1))).toEqual(["body.glb", "head-young.glb", "dress.glb", "ladle.glb"]);
    reads = [];
    meg({ main: "dress", feet: "boots" });
    view.changed();
    await vi.waitFor(() => expect(reads.map((url) => url.split("/").at(-1))).toEqual(["boots.glb"]));
  });
});

describe("a body and a part on their own", () => {
  it("show their model once it is made, and say to generate it before", async () => {
    for (const [collection, id] of [["bodies", "crone"], ["parts", "ladle"]] as const) {
      const view = new FakeView(collection, id);
      view.records.set(collection, [{ id, name: id }]);
      mounted(view);
      expect(notes()).toHaveLength(1);
      stop!();
      host.remove();
      view.made.add(`${collection}/${id}`);
      mounted(view);
      await shown();
      expect(notes()).toEqual([]);
      expect(stage().getAttribute("data-figures")).toBe("1");
      stop!();
      stop = null;
      host.remove();
    }
    expect(reads).toEqual(["/bodies/crone.glb", "/parts/ladle.glb"]);
  });
});

describe("a prop", () => {
  it("stands beside a man for scale once his body is made, and says to generate it before", async () => {
    const view = new FakeView("props", "hut");
    view.records.set("props", [{ id: "hut", name: "Hut" }]);
    mounted(view);
    expect(notes()).toHaveLength(1);
    stop!();
    host.remove();
    view.made.add("props/hut");
    mounted(view);
    await shown();
    expect(notes()).toEqual([]);
    expect(stage().getAttribute("data-figures")).toBe("1");
    stop!();
    host.remove();
    view.made.add("bodies/man");
    mounted(view);
    await shown();
    expect(stage().getAttribute("data-figures")).toBe("2");
    expect(reads).toEqual(["/props/hut.glb", "/props/hut.glb", "/bodies/man.glb"]);
  });
});
