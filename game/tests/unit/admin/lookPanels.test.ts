// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { BLANK_LOOK } from "../../../admin/lootingHell/looks/look.ts";
import { lootingHellPanels, stageViewer } from "../../../admin/lootingHell/looks/panels.ts";
import type { ModelLoader } from "../../../admin/stage/figure.ts";
import type { Version, VersionChoice } from "../../../admin/stage/versions.ts";
import { FakeView } from "./fakePanelView.ts";
import { FULL, twoVersions } from "./stage/fakeVersions.ts";
import { tinyFigure, tinyPart } from "./stage/tinyModels.ts";

/** Longer than the panel waits after an edit before it draws again. */
const AFTER_EDITS = 1000;

const recruit = (name: string, look: JsonObject): JsonObject => ({ id: name.toLowerCase(), name, look: { ...BLANK_LOOK, ...look } });
const figure = (id: string, clothes: JsonObject = {}): JsonObject => ({ id, name: id, body: { build: "woman" }, head: { head: "head-young", hair: "none" }, clothes: { main: "dress", feet: "none", ...clothes }, hands: { right: null, left: null } });

let reads: string[] = [];
let host: HTMLElement;
let stop: (() => void) | null = null;
let version: VersionChoice;
let pixel: Version;

/** Models with a skeleton: bodies, the wardrobe's pieces made for a build, and whole figures. */
const RIGGED = /^\/bodies\/|\/wardrobe\/(woman|man)\/|\/trial\/dressed\/(?!.*\/held\/)/;

/** Reads models for one test: what a stage already left still reads isn't counted in the next. */
function loader(): ModelLoader {
  const read = reads;
  return (url) => {
    read.push(url);
    return Promise.resolve(RIGGED.test(url) ? tinyFigure() : tinyPart());
  };
}
const filesRead = () => reads.map((url) => url.split("/").at(-1));

const panels = () => lootingHellPanels(() => new NullEngine(), loader(), version);

/** The record's panel, on a page of its own: the one beside it, or the one in a section. */
function mounted(view: FakeView, { inSection = false } = {}): void {
  const panel = panels().find((candidate) => candidate.collection === view.collection && (candidate.section !== undefined) === inSection)!;
  host = document.createElement("div");
  document.body.append(host);
  stop = panel.mount(host, view);
}

const stage = () => host.querySelector(".stage")!;
const notes = () => [...host.querySelectorAll('[data-testid="panel-notes"] li')].map((note) => note.textContent);
const shown = () => vi.waitFor(() => expect(stage().getAttribute("data-state")).not.toBe("loading"));
const versions = () => host.querySelector<HTMLElement>(".version-switch")!;
const tag = () => host.querySelector<HTMLElement>(".version-tag")!;

beforeEach(() => {
  ({ choice: version, pixel } = twoVersions());
});

afterEach(() => {
  stop?.();
  stop = null;
  host.remove();
  reads = [];
  vi.useRealTimers();
});

describe("a warband's page", () => {
  const band = (): FakeView => {
    const view = new FakeView("warbands", "mob");
    view.records.set("figures", [figure("hag"), figure("brute")]);
    view.records.set("warbands", [{ id: "mob", recruits: [{ id: "a", name: "Hag", figure: "hag" }, { id: "b", name: "Brute", figure: "brute" }, { id: "c", name: "Nobody", figure: null }] }]);
    return view;
  };

  it("shows one fighter type beside it, and the whole band in a section, with a note on each that has no figure", async () => {
    mounted(band());
    await shown();
    expect(stage().getAttribute("data-figures")).toBe("1");
    stop!();
    host.remove();
    mounted(band(), { inSection: true });
    await shown();
    expect(stage().getAttribute("data-figures")).toBe("2");
    expect(notes()).toHaveLength(1);
  });

  it("turns to the fighter type the user turns to", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const view = band();
    mounted(view);
    expect(notes()).toHaveLength(0);
    view.turnedTo.set("recruits", "c");
    view.changed();
    vi.advanceTimersByTime(AFTER_EDITS);
    expect(notes()).toHaveLength(1);
  });
});

describe("a figure dressed from the wardrobe", () => {
  const meg = (view: FakeView, record: JsonObject) => view.records.set("figures", [record]);

  it("stands large beside its choices, in what it wears, and changes as they do", async () => {
    const view = new FakeView("figures", "meg");
    meg(view, { ...figure("meg"), hands: { right: "ladle" } });
    mounted(view);
    await shown();
    expect(panels().find((panel) => panel.collection === "figures")).toMatchObject({ large: true });
    expect(filesRead()).toEqual(["body.glb", "head-young.glb", "dress.glb", "ladle.glb"]);
    reads.length = 0;
    meg(view, { ...figure("meg", { feet: "boots" }), hands: { right: "ladle" } });
    view.changed();
    await vi.waitFor(() => expect(filesRead()).toEqual(["boots.glb"]));
  });

  it("is drawn again after an edit once the typing stops, and only when what it shows changed", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const view = new FakeView("figures", "meg");
    meg(view, figure("meg"));
    mounted(view);
    meg(view, figure("meg", { feet: "boots" }));
    view.changed();
    view.changed();
    expect(filesRead()).not.toContain("boots.glb");
    vi.advanceTimersByTime(AFTER_EDITS);
    vi.useRealTimers();
    await vi.waitFor(() => expect(filesRead()).toContain("boots.glb"));
    await shown();
    const before = reads.length;
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    meg(view, { ...figure("meg", { feet: "boots" }), name: "Mad Meg" });
    view.changed();
    vi.advanceTimersByTime(AFTER_EDITS);
    expect(stage().getAttribute("data-state")).toBe("shown");
    expect(reads.length).toBe(before);
  });

  it("stops listening, to edits and to the version, and takes itself off the page when the record is left", () => {
    const view = new FakeView("figures", "gone");
    mounted(view);
    expect(view.listening).toBe(1);
    stop!();
    stop = null;
    expect(view.listening).toBe(0);
    expect(host.children).toHaveLength(0);
    version.choose(pixel);
    expect(reads).toEqual([]);
  });
});

describe("the version a panel shows", () => {
  it("is full quality until pixel art is chosen, which every panel then keeps to", async () => {
    const view = new FakeView("figures", "hag");
    view.records.set("figures", [figure("hag")]);
    mounted(view);
    await shown();
    expect(versions().hidden).toBe(false);
    expect(stage().getAttribute("data-version")).toBe("full");
    expect(filesRead()).toContain("dress.glb");
    reads.length = 0;
    [...versions().querySelectorAll("button")].at(-1)!.click();
    await vi.waitFor(() => expect(stage().getAttribute("data-version")).toBe("pixel"));
    await shown();
    expect(filesRead()[0]).toBe("hag.glb");
    stop!();
    host.remove();
    mounted(view);
    await shown();
    expect(stage().getAttribute("data-version")).toBe("pixel");
  });

  it("can't be chosen for what was never made in pixel art, which stays in full quality", async () => {
    version.choose(pixel);
    const view = new FakeView("figures", "meg");
    view.records.set("figures", [figure("meg")]);
    mounted(view);
    await shown();
    expect(versions().hidden).toBe(true);
    expect(stage().getAttribute("data-version")).toBe("full");
    expect(tag().hidden).toBe(true);
  });

  it("says when a thing was only made simple so far, but not while it is looked at in pixel art", () => {
    const view = new FakeView("props", "hut");
    view.records.set("props", [{ id: "hut", name: "Hut" }]);
    view.made.add("props/hut");
    mounted(view);
    expect(tag().hidden).toBe(false);
    version.choose(pixel);
    expect(tag().hidden).toBe(true);
  });
});

describe("a thing not made yet", () => {
  it("is asked for in a note, until its model is made", async () => {
    for (const collection of ["bodies", "parts", "props"]) {
      const view = new FakeView(collection, "thing");
      view.records.set(collection, [{ id: "thing", name: "Thing" }]);
      mounted(view);
      expect(notes()).toHaveLength(1);
      stop!();
      host.remove();
      view.made.add(`${collection}/thing`);
      mounted(view);
      await shown();
      expect(notes()).toEqual([]);
      expect(stage().getAttribute("data-figures")).toBe("1");
      stop!();
      stop = null;
      host.remove();
    }
  });
});

describe("the big 3D view of a made model", () => {
  it("shows the model asked for, reads it only once however often it is asked, and shows nothing when asked", async () => {
    host = document.createElement("div");
    document.body.append(host);
    const view = stageViewer(() => new NullEngine(), loader(), FULL)(host, new FakeView("warbands", "mob"));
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
    const view = stageViewer(() => new NullEngine(), loader(), FULL)(host, record);
    view.show({ url: "/bodies/fighters/mob/brute.glb", label: "Brute", cell: { grid: "fighters", row: "mob", column: "brute" } });
    await shown();
    expect(reads).toEqual(["/bodies/fighters/mob/brute.glb", "/parts/ladle.glb"]);
    view.dispose();
  });
});
