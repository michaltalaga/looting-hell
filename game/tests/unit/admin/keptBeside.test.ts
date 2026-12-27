// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { asArray, objectAt, textOf } from "../../../admin/editor/json.ts";
import type { Json, JsonObject } from "../../../admin/editor/json.ts";
import type { EditorContent, GroupField, KeptBeside, PanelView } from "../../../admin/editor/schema.ts";
import { EditorApp } from "../../../admin/editor/view/editorApp.ts";
import type { Place } from "../../../admin/editor/view/editorApp.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { MemoryStore } from "./support.ts";

const bagOf = (porter: JsonObject): readonly Json[] => asArray(porter["bag"]);

/** A porter shows the first thing in their bag in the hand, and keeps nothing of that with their looks; a second hand is there only once the first has something. */
const FROM_THE_BAG: KeptBeside = {
  read: (porter) => {
    const [first = null] = bagOf(porter);
    return { ...objectAt(porter, "looks"), hand: { held: first, ...(first === null ? {} : { waves: true }) } };
  },
  write: (porter, looks) => {
    const { held } = objectAt(looks, "hand");
    return { ...porter, bag: [...(held ? [held] : []), ...bagOf(porter).slice(1)], looks: { head: objectAt(looks, "head") } };
  },
};

const LOOKS: GroupField = {
  kind: "group",
  key: "looks",
  label: "Looks",
  folded: true,
  apart: true,
  keptBeside: FROM_THE_BAG,
  fields: [
    { kind: "group", key: "head", label: "Head", fields: [{ kind: "choice", key: "cap", label: "Cap", buttons: true, options: [{ id: "none", label: "None", empty: true }, { id: "red", label: "Red" }] }] },
    {
      kind: "group",
      key: "hand",
      label: "Hand",
      fields: [
        { kind: "ref", key: "held", label: "Held", collection: "things", none: "Empty", buttons: true, offers: (thing) => thing["heavy"] !== true },
        { kind: "choice", key: "grip", label: "Grip", buttons: true, options: [{ id: "firm", label: "Firm" }], shownWhen: { key: "waves" } },
        { kind: "choice", key: "gesture", label: "Gesture", buttons: true, options: [{ id: "wave", label: "Wave" }], shownWhen: { key: "waves", not: true } },
      ],
    },
  ],
};

/** Porters, each with a bag of things, listed on their card with where each is. */
const STATION: EditorContent = {
  title: "Station",
  collections: [
    {
      id: "crews",
      label: "Crews",
      itemLabel: "crew",
      canAdd: false,
      schema: {
        titleKey: "name",
        fields: [
          { kind: "text", key: "name", label: "Name" },
          {
            kind: "list",
            key: "porters",
            label: "Porters",
            itemLabel: "porter",
            layout: "folded",
            previewed: true,
            item: {
              titleKey: "name",
              fields: [
                { kind: "text", key: "name", label: "Name" },
                { kind: "refs", key: "bag", label: "Bag", collection: "things", parts: [{ label: "Lights", only: { key: "light", has: true }, cards: "light", whereabouts: (index) => (index === 0 ? "in hand" : "in the bag") }, { label: "Others", only: { key: "light", has: false }, whereabouts: (index) => (index === 0 ? "in hand" : undefined) }] },
                LOOKS,
              ],
              blank: (_existing, name) => ({ id: name, name }),
            },
          },
        ],
        blank: (_existing, name) => ({ id: name, name }),
      },
    },
    {
      id: "things",
      label: "Things",
      itemLabel: "thing",
      canAdd: false,
      schema: { titleKey: "name", fields: [{ kind: "text", key: "name", label: "Name" }, { kind: "group", key: "light", label: "Light", optional: true, fields: [{ kind: "number", key: "glow", label: "Glow", min: 0, max: 9 }] }], blank: (_existing, name) => ({ id: name, name }) },
    },
  ],
  comparisons: [],
  check: { problems: () => [] },
  panels: [{ collection: "crews", edits: { list: "porters", group: "looks" }, mount: (host: HTMLElement, view: PanelView) => (host.append(view.chosen!.element), () => {}) }],
};

const JO: JsonObject = { id: "jo", name: "Jo", bag: ["lamp", "rope"], looks: { head: { cap: "none" } } };

let root: HTMLElement;
let store: MemoryStore;
let workspace: Workspace;
let unmount: () => void;

beforeEach(async () => {
  root = document.createElement("div");
  document.body.append(root);
  store = new MemoryStore({
    crews: [{ id: "night", name: "Night", porters: [JO] }],
    things: [{ id: "lamp", name: "Lamp", light: { glow: 5 } }, { id: "candle", name: "Candle", light: { glow: 1 } }, { id: "rope", name: "Rope" }, { id: "trunk", name: "Trunk", heavy: true }],
  });
  workspace = new Workspace(STATION, store);
  await workspace.load();
  let place: Place | null = { kind: "record", collection: "crews", id: "night" };
  unmount = new EditorApp(workspace, { get: () => place, set: (next) => (place = next) }).mount(root);
  card().open = true;
});
afterEach(() => {
  unmount();
  root.remove();
});

const card = () => root.querySelector<HTMLDetailsElement>('details[data-item="jo"]')!;
const over = () => root.querySelector<HTMLElement>('[data-testid="chosen"]')!;
const line = (place: string) => over().querySelector<HTMLElement>(`[data-place="${place}"]`);
const row = (within: ParentNode, label: string) => within.querySelector<HTMLElement>(`[role=group][aria-label="${label}"]`);
const press = (within: ParentNode, name: string) => [...within.querySelectorAll("button")].find((button) => button.textContent === name)!.click();
const pressed = (within: ParentNode) => [...within.querySelectorAll('button[aria-pressed="true"]')].map((button) => button.textContent);
const jo = () => asArray(workspace.record("crews", "night")!["porters"])[0] as JsonObject;
/** What the card's list says it holds, and where each is. */
const listed = () => [...card().querySelectorAll(".ref-card header, .ref-parts .chip")].map((entry) => [entry.querySelector("a")?.textContent ?? entry.firstChild!.textContent, entry.querySelector(".chip-note")?.textContent ?? ""].join(": "));

describe("a choice kept beside its group", () => {
  it("shows on the card, in its group and over the panel as the one thing it is", () => {
    expect(listed()).toEqual(["Lamp: in hand", "Rope: "]);
    expect(pressed(row(card(), "Held")!)).toEqual(["Lamp"]);
    expect(line("hand.held")!.querySelector(".chosen-value")!.textContent).toBe("Lamp");
  });

  it("changed over the panel changes the list on the card, and is kept there alone", () => {
    line("hand.held")!.querySelector<HTMLElement>(".chosen-head")!.click();
    press(line("hand.held")!, "Candle");
    expect(jo()).toEqual({ ...JO, bag: ["candle", "rope"] });
    expect(listed()).toEqual(["Candle: in hand", "Rope: "]);
    expect(pressed(row(card(), "Held")!)).toEqual(["Candle"]);
  });

  it("changed in the list shows in the group and over the panel", () => {
    root.querySelector<HTMLElement>('[aria-label="Remove Lamp"]')!.click();
    expect(listed()).toEqual(["Rope: in hand"]);
    expect(pressed(row(card(), "Held")!)).toEqual(["Rope"]);
    expect(line("hand.held")!.querySelector(".chosen-value")!.textContent).toBe("Rope");
  });

  it("brings and hides what depends on it, though the group keeps nothing of it", () => {
    expect([row(card(), "Grip") !== null, row(card(), "Gesture") !== null]).toEqual([true, false]);
    press(row(card(), "Held")!, "Empty");
    press(row(card(), "Held")!, "Empty");
    expect(jo()["bag"]).toEqual([]);
    expect([row(card(), "Grip") !== null, row(card(), "Gesture") !== null]).toEqual([false, true]);
  });

  it("leaves the list as it is while the rest of the group is changed", () => {
    press(row(card(), "Cap")!, "Red");
    expect(jo()).toEqual({ ...JO, looks: { head: { cap: "red" } } });
  });

  it("changed back counts as unchanged, and is saved with the record's other changes", async () => {
    press(row(card(), "Held")!, "Candle");
    expect(workspace.unsavedCount()).toBe(1);
    press(row(card(), "Held")!, "Lamp");
    expect(workspace.unsavedCount()).toBe(0);
    press(row(card(), "Held")!, "Candle");
    await workspace.save();
    expect(asArray(store.saves[0]!.record["porters"])).toEqual([{ ...JO, bag: ["candle", "rope"] }]);
  });
});

describe("a reference that offers only some records", () => {
  it("leaves out those it doesn't let through, unless one of them is chosen already", () => {
    const labels = () => [...row(card(), "Held")!.querySelectorAll("button")].map((button) => textOf(button.textContent));
    expect(labels()).toEqual(["Empty", "Candle", "Lamp", "Rope"]);
    workspace.edit("crews", "night", ["porters", 0, "bag"], ["trunk"]);
    unmount();
    let place: Place | null = { kind: "record", collection: "crews", id: "night" };
    unmount = new EditorApp(workspace, { get: () => place, set: (next) => (place = next) }).mount(root);
    expect(labels()).toContain("Trunk");
  });
});
