// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ItemPictures } from "../../../admin/editor/itemPictures.ts";
import { asArray, isJsonObject, textOf } from "../../../admin/editor/json.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { ChosenThings, EditorContent, GroupField, ItemStarts, PanelView, RecordSchema } from "../../../admin/editor/schema.ts";
import { uniqueName } from "../../../admin/editor/ids.ts";
import { EditorApp } from "../../../admin/editor/view/editorApp.ts";
import type { Place } from "../../../admin/editor/view/editorApp.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { MemoryStore } from "./support.ts";

/** How a singer of a choir is dressed for the stage: a hat that may be dyed, a scarf only under a cap, a mask, and what they hold. */
const DRESS: GroupField = {
  kind: "group",
  key: "dress",
  label: "Dress",
  folded: true,
  apart: true,
  fields: [
    { kind: "text", key: "note", label: "Note", hidden: true },
    {
      kind: "group",
      key: "head",
      label: "Head",
      fields: [
        { kind: "choice", key: "hat", label: "Hat", buttons: true, options: [{ id: "none", label: "None", empty: true }, { id: "cap", label: "Cap" }, { id: "crown", label: "Crown" }] },
        { kind: "color", key: "hatColour", label: "Hat colour", shownWhen: { key: "hat", is: ["cap"] }, unset: "#112233" },
        { kind: "choice", key: "scarf", label: "Scarf", buttons: true, options: [{ id: "none", label: "None", empty: true }, { id: "wool", label: "Wool" }], shownWhen: { key: "hat", is: ["cap"] } },
        { kind: "choice", key: "mask", label: "Mask", buttons: true, options: [{ id: "none", label: "None", empty: true }, { id: "fox", label: "Fox" }] },
      ],
    },
    { kind: "group", key: "hands", label: "Hands", fields: [{ kind: "ref", key: "right", label: "Right hand", collection: "props", none: "Empty", buttons: true }] },
  ],
};

const SINGER: RecordSchema = {
  titleKey: "name",
  fields: [{ kind: "text", key: "name", label: "Name" }, DRESS],
  blank: (_existing, name) => singer(name, {}),
};

const VOICES: ItemStarts = {
  pictured: true,
  from: () => [{ id: "alto", label: "Alto" }, { id: "bass", label: "Bass" }],
  item: ({ label }, existing) => {
    const name = uniqueName(label, existing.map((item) => textOf(item["name"])));
    return singer(name, { hat: "crown" });
  },
};

/** One of the choir's singers sings alone, picked from those there are. */
const SOLOS: ItemStarts = {
  from: (choir) => asArray(choir["singers"]).filter(isJsonObject).map((one) => ({ id: textOf(one["id"]), label: textOf(one["name"]) })),
  item: ({ id, label }) => ({ id, name: `Solo of ${label}` }),
};

function singer(name: string, head: JsonObject, right = ""): JsonObject {
  return { id: name.toLowerCase().replaceAll(" ", "-"), name, dress: { note: "", head: { hat: "none", hatColour: "", scarf: "none", mask: "none", ...head }, hands: { right } } };
}

const MARY = { id: "mary", name: "Mary", singers: [singer("Ann", { hat: "cap", hatColour: "#ff0000" }, "bell"), singer("Bo", { mask: "fox" })], solos: [] };

let root: HTMLElement;
let store: MemoryStore;
let workspace: Workspace;
let chosen: ChosenThings;
let app: EditorApp;
let unmount: () => void;
let pictured: string[];

/** Choirs, whose singers are lines that fold, and one shown at a time in a panel that lays what they wear over itself. */
const CHOIRS: EditorContent = {
  title: "Choirs",
  collections: [
    {
      id: "choirs",
      label: "Choirs",
      itemLabel: "choir",
      canAdd: false,
      schema: {
        titleKey: "name",
        fields: [
          { kind: "text", key: "name", label: "Name" },
          { kind: "list", key: "singers", label: "Singers", itemLabel: "singer", item: SINGER, layout: "folded", previewed: true, starts: VOICES },
          { kind: "list", key: "solos", label: "Solos", itemLabel: "solo", item: { titleKey: "name", fields: [{ kind: "text", key: "name", label: "Name" }], blank: (_existing, name) => ({ id: name, name }) }, layout: "rows", starts: SOLOS },
        ],
        blank: (_existing, name) => ({ id: name, name, singers: [], solos: [] }),
      },
    },
    { id: "soloists", label: "Soloists", itemLabel: "soloist", canAdd: false, schema: SINGER },
    { id: "props", label: "Props", itemLabel: "prop", canAdd: true, schema: { titleKey: "name", fields: [], blank: (_existing, name) => ({ id: name, name }) } },
  ],
  comparisons: [],
  check: { problems: () => [] },
  panels: [{ collection: "choirs", edits: { list: "singers", group: "dress" }, mount: showChosen }, { collection: "soloists", edits: { group: "dress" }, mount: showChosen }],
};

function showChosen(host: HTMLElement, view: PanelView): () => void {
  chosen = view.chosen!;
  host.append(chosen.element);
  return () => {};
}

const PICTURES: ItemPictures = {
  pictureOf: (list, item, record) => {
    pictured.push(`${record.recordId} ${list} ${textOf(item["name"])}`);
    return Promise.resolve(item["name"] === "Bass" ? null : "data:image/png;base64,AAAA");
  },
};

beforeEach(async () => {
  root = document.createElement("div");
  document.body.append(root);
  pictured = [];
  store = new MemoryStore({ choirs: [MARY, { ...MARY, id: "empty", name: "Empty", singers: [] }], soloists: [singer("Eve", { hat: "cap" }, "bell")], props: [{ id: "bell", name: "Bell" }, { id: "book", name: "Book" }] });
  workspace = new Workspace(CHOIRS, store);
  await workspace.load();
  openAt("choirs", "mary");
});

function openAt(collection: string, id: string): void {
  let place: Place | null = { kind: "record", collection, id };
  app = new EditorApp(workspace, { get: () => place, set: (next) => (place = next) }, { pictures: PICTURES });
  unmount = app.mount(root);
}

afterEach(() => {
  unmount();
  root.remove();
});

const over = () => root.querySelector<HTMLElement>('[data-testid="chosen"]')!;
const lines = () => [...over().querySelectorAll<HTMLElement>("[data-place]")];
const line = (place: string) => over().querySelector<HTMLElement>(`[data-place="${place}"]`)!;
/** What the list says, a line for each thing: its place and what is chosen there. */
const said = () => lines().map((element) => `${element.dataset["place"]}: ${element.querySelector(".chosen-value")!.textContent}`);
const colourOf = (place: string) => {
  const swatch = line(place).querySelector<HTMLElement>(".chosen-colour")!;
  return swatch.hidden ? null : swatch.style.background;
};
const press = (within: ParentNode, name: string) => [...within.querySelectorAll("button")].find((button) => button.textContent === name)!.click();
const head = (place: string) => line(place).querySelector<HTMLButtonElement>(".chosen-head")!;
const adder = () => over().querySelector<HTMLElement>(".chosen-add")!;
const card = (id: string) => root.querySelector<HTMLDetailsElement>(`details[data-item="${id}"]`)!;
const cardRow = (id: string, label: string) => card(id).querySelector<HTMLElement>(`[role=group][aria-label="${label}"]`)!;
const pressed = (within: ParentNode) => [...within.querySelectorAll('button[aria-pressed="true"]')].map((button) => button.textContent);
const dressOf = (index: number) => ((workspace.record("choirs", "mary")!["singers"] as JsonObject[])[index]!["dress"] as { head: JsonObject; hands: JsonObject });

describe("what the item shown has on, laid over the panel", () => {
  it("lists only what there is, with its colour, in the order of the card", () => {
    expect(said()).toEqual(["head.hat: Cap", "hands.right: Bell"]);
    expect(colourOf("head.hat")).toBe("rgb(255, 0, 0)");
    expect(colourOf("hands.right")).toBeNull();
    expect(over().getAttribute("aria-label")).toContain("Ann");
  });

  it("opens a line into its choices, one line at a time, and closes it at a second click", () => {
    head("head.hat").click();
    expect(pressed(line("head.hat"))).toEqual(["Cap"]);
    head("hands.right").click();
    expect(lines().filter((element) => element.querySelector(".chosen-choices")).map((element) => element.dataset["place"])).toEqual(["hands.right"]);
    head("hands.right").click();
    expect(over().querySelector(".chosen-choices")).toBeNull();
  });

  it("changes the item, on its card and in the list at once, and a change on the card shows here", () => {
    card("ann").open = true;
    head("head.hat").click();
    press(line("head.hat"), "Crown");
    expect(dressOf(0).head["hat"]).toBe("crown");
    expect(said()).toContain("head.hat: Crown");
    expect(pressed(cardRow("ann", "Hat"))).toEqual(["Crown"]);
    // The colour goes with a cap alone.
    expect(colourOf("head.hat")).toBeNull();
    press(cardRow("ann", "Hat"), "Cap");
    expect(said()).toContain("head.hat: Cap");
    expect(pressed(line("head.hat"))).toEqual(["Cap"]);
    press(cardRow("ann", "Right hand"), "Book");
    expect(said()).toContain("hands.right: Book");
  });

  it("keeps the line that is open while its colour is changed, so a colour picker isn't closed under the hand", () => {
    head("head.hat").click();
    const input = line("head.hat").querySelector<HTMLInputElement>('input[type="color"]')!;
    input.value = "#00ff00";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(input.isConnected).toBe(true);
    expect(colourOf("head.hat")).toBe("rgb(0, 255, 0)");
    expect(dressOf(0).head["hatColour"]).toBe("#00ff00");
  });

  it("offers what isn't there behind one button, and opens what is picked, which stays open while nothing is chosen in it", () => {
    press(adder(), "+ Add");
    expect([...adder().querySelectorAll(".choice")].map((button) => button.textContent)).toEqual(["Scarf", "Mask"]);
    press(adder(), "Mask");
    expect(said()).toContain("head.mask: None");
    press(line("head.mask"), "Fox");
    expect(said()).toEqual(["head.hat: Cap", "head.mask: Fox", "hands.right: Bell"]);
    press(line("head.mask"), "None");
    expect(line("head.mask")).not.toBeNull();
    head("head.mask").click();
    expect(line("head.mask")).toBeNull();
  });

  it("opens the choices of a thing that was clicked in the panel, and marks the one pointed at", () => {
    chosen.open("hands.right");
    expect(head("hands.right").getAttribute("aria-expanded")).toBe("true");
    chosen.point("head.hat");
    expect(lines().filter((element) => element.classList.contains("pointed-at"))).toEqual([line("head.hat")]);
    chosen.point(null);
    expect(over().querySelector(".pointed-at")).toBeNull();
  });

  it("turns to the item the page turns to, changes that one alone, and has nothing to say where there is none", () => {
    card("bo").querySelector<HTMLButtonElement>('button[aria-label^="Preview "]')!.click();
    expect(said()).toEqual(["head.mask: Fox"]);
    press(adder(), "+ Add");
    press(adder(), "Hat");
    press(line("head.hat"), "Crown");
    expect(dressOf(1).head["hat"]).toBe("crown");
    expect(dressOf(0).head["hat"]).toBe("cap");
    app.go({ kind: "record", collection: "choirs", id: "empty" });
    expect(over().childElementCount).toBe(0);
  });

  it("is saved, or dropped, with all else that was changed", async () => {
    head("hands.right").click();
    press(line("hands.right"), "Book");
    press(root, "Discard");
    expect(said()).toContain("hands.right: Bell");
    press(line("hands.right"), "Book");
    await workspace.save();
    expect(store.saves).toHaveLength(1);
    expect((store.saves[0]!.record["singers"] as { dress: { hands: JsonObject } }[])[0]!.dress.hands).toEqual({ right: "book" });
  });
});

describe("adding an item by what it starts as", () => {
  const cards = () => root.querySelector<HTMLElement>(".start-cards")!;

  it("shows a picture of each behind a button, taken only once somebody looks, with a name where there is none", async () => {
    expect(cards().hidden).toBe(true);
    expect(pictured).toEqual([]);
    press(root, "+ Add singer");
    expect(cards().hidden).toBe(false);
    expect(pictured).toEqual(["mary singers Alto", "mary singers Bass"]);
    await Promise.resolve();
    expect([...cards().querySelectorAll(".start-card")].map((start) => [start.textContent, start.querySelector("img") !== null])).toEqual([["Alto", true], ["Bass", false]]);
    press(root, "+ Add singer");
    expect(cards().hidden).toBe(true);
  });

  it("adds the one picked under a name of its own, opens it and turns the panel to it", () => {
    for (const _again of [1, 2]) {
      press(root, "+ Add singer");
      press(cards(), "Alto");
    }
    expect((workspace.record("choirs", "mary")!["singers"] as JsonObject[]).map((one) => one["name"])).toEqual(["Ann", "Bo", "Alto", "Alto 2"]);
    expect(card("alto-2").open).toBe(true);
    expect(over().getAttribute("aria-label")).toContain("Alto 2");
    expect(said()).toEqual(["head.hat: Crown"]);
    expect(root.querySelector('input[aria-label="Name of the new singer"]')).toBeNull();
  });

  it("picks from a list where there are no pictures, of what the record has now", () => {
    const picker = root.querySelector<HTMLSelectElement>('select[aria-label="Add solo"]')!;
    expect([...picker.options].map((option) => option.textContent)).toEqual(["+ Add solo", "Ann", "Bo"]);
    picker.value = "bo";
    picker.dispatchEvent(new Event("change", { bubbles: true }));
    expect(workspace.record("choirs", "mary")!["solos"]).toEqual([{ id: "bo", name: "Solo of Bo" }]);
  });
});

describe("what a thing with a page of its own has on, laid over that page's panel", () => {
  beforeEach(() => {
    unmount();
    openAt("soloists", "eve");
  });

  it("lists it and changes it, on the page and in the list at once", () => {
    expect(said()).toEqual(["head.hat: Cap", "hands.right: Bell"]);
    expect(over().getAttribute("aria-label")).toContain("Eve");
    head("head.hat").click();
    press(line("head.hat"), "Crown");
    expect(said()).toContain("head.hat: Crown");
    expect((workspace.record("soloists", "eve")!["dress"] as { head: JsonObject }).head["hat"]).toBe("crown");
  });
});
