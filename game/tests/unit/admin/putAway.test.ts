// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FactoryGrid, GridCells } from "../../../admin/editor/grids.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { MadeFiles } from "../../../admin/editor/madeFiles.ts";
import { menuTree } from "../../../admin/editor/menu.ts";
import type { MenuEntry, MenuNode } from "../../../admin/editor/menu.ts";
import type { Collection, EditorContent, Field, PanelView } from "../../../admin/editor/schema.ts";
import { EditorApp } from "../../../admin/editor/view/editorApp.ts";
import type { Place } from "../../../admin/editor/view/editorApp.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { BANDS_CONTENT, MemoryStore, bandsData } from "./support.ts";

const POSTERS: FactoryGrid = { id: "posters", label: "Posters", rowLabel: "Band", columnLabel: "Side", rowsOnRecords: { collection: "bands", label: "Posters" }, rows: () => [{ id: "loud", label: "The Loud" }], columns: () => [{ id: "front", label: "Front" }], cellFrom: () => null };

/** The changes each collection of the bands' content gets for these tests. */
function contentWith(changes: Readonly<Record<string, Partial<Collection>>>, more: Partial<EditorContent> = {}): EditorContent {
  const content = BANDS_CONTENT();
  return { ...content, collections: content.collections.map((collection) => ({ ...collection, ...changes[collection.id] })), ...more };
}

const LUTE_AWAY: Partial<Collection> = { putAway: (instrument) => instrument["id"] === "lute" };
const VENUES: Collection = { id: "venues", label: "Venues", itemLabel: "venue", canAdd: false, given: [{ id: "barn", name: "Barn" }], schema: { titleKey: "name", fields: [], blank: () => ({}) } };

let root: HTMLElement;
let workspace: Workspace;
let app: EditorApp;
let unmount: () => void;

async function open(content: EditorContent, at: Place): Promise<void> {
  let place: Place | null = at;
  workspace = new Workspace(content, new MemoryStore(bandsData()));
  await workspace.load();
  const made: MadeFiles = { madeFrom: () => Promise.resolve(new Map()), make: () => Promise.resolve({ made: true }), fileUrl: () => "" };
  const grids = { madeFrom: () => Promise.resolve({}) } as unknown as GridCells;
  app = new EditorApp(workspace, { get: () => place, set: (next) => (place = next) }, { made, grids });
  await app.readMadeFiles();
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

const LOUD: Place = { kind: "record", collection: "bands", id: "loud" };
type Names = string | [string, ...Names[]];
const namesOf = (nodes: readonly MenuNode[]): Names[] => nodes.map((node) => (node.kind === "leaf" ? node.label : [node.label, ...namesOf(node.nodes)]));
const menuOf = (content: EditorContent, grids: readonly FactoryGrid[] = []) => {
  const records = new Map<string, readonly JsonObject[]>(Object.entries(bandsData()));
  return namesOf(menuTree({ content, records, grids, isUnsaved: () => false }));
};
/** What a list offers to pick, its own words aside. */
const offered = (select: HTMLSelectElement) => [...select.options].filter((option) => option.value !== "").map((option) => option.textContent);
const selectNamed = (label: string) => [...root.querySelectorAll("label")].find((candidate) => candidate.querySelector(".label")?.textContent === label)!.querySelector("select")!;

describe("what was put away", () => {
  it("has no line in the menu, whether arranged there or left out of it, all of a collection or a record of it, or a grid", () => {
    const menu: MenuEntry[] = [{ kind: "records", collection: "instruments" }];
    expect(menuOf(contentWith({ instruments: LUTE_AWAY, styles: { putAway: true } }, { menu }), [{ ...POSTERS, putAway: true }])).toEqual([["Instruments", "Drum", "Harp"], "Members side by side", ["Bands", "The Loud", "The Quiet"]]);
  });

  it("is offered nowhere, but still named where it was chosen before", async () => {
    await open(contentWith({ instruments: LUTE_AWAY }), LOUD);
    expect(offered(selectNamed("Signature instrument"))).toEqual(["Drum", "Harp"]);
    workspace.edit("bands", "loud", ["signature"], "lute");
    app.go({ kind: "record", collection: "bands", id: "quiet" });
    app.go(LOUD);
    expect(offered(selectNamed("Signature instrument"))).toEqual(["Drum", "Harp", "Lute"]);
  });

  it("still opens at its address, and leaves no grid on a record's page", async () => {
    await open(contentWith({ instruments: LUTE_AWAY }, { grids: [POSTERS] }), LOUD);
    expect(root.querySelector('[data-grid-row="posters/loud"], [data-cell="loud/front"]')).not.toBeNull();
    unmount();
    await open(contentWith({ instruments: LUTE_AWAY }, { grids: [{ ...POSTERS, putAway: true }] }), LOUD);
    expect(root.querySelector('[data-grid-row="posters/loud"], [data-cell="loud/front"]')).toBeNull();
    app.go({ kind: "record", collection: "instruments", id: "lute" });
    expect(root.querySelector('[data-record="instruments/lute"]')).not.toBeNull();
  });
});

describe("records that come later in the menu", () => {
  it("fold after the others under their own label, in each group and beside them", () => {
    const menu: MenuEntry[] = [{ kind: "records", collection: "instruments", by: { key: "family", groups: [{ value: "strings", label: "With strings" }] }, later: { label: "To tune", holds: (instrument) => instrument["id"] !== "harp" } }];
    expect(menuOf(contentWith({}, { menu }))[0]).toEqual(["Instruments", ["With strings", "Harp", ["To tune", "Lute"]], ["To tune", "Drum"]]);
  });

  it("have no fold of their own where there are none", () => {
    const menu: MenuEntry[] = [{ kind: "records", collection: "instruments", later: { label: "To tune", holds: () => false } }];
    expect(menuOf(contentWith({}, { menu }))[0]).toEqual(["Instruments", "Drum", "Harp", "Lute"]);
  });
});

describe("records the game's code gives", () => {
  it("are shown without being read from the store, on a page all for what it shows", async () => {
    const view = { collection: "venues", mount: (host: HTMLElement) => (host.append("the barn"), () => undefined) };
    const content = BANDS_CONTENT();
    await open({ ...content, collections: [...content.collections, VENUES], panels: [view] }, { kind: "record", collection: "venues", id: "barn" });
    expect(workspace.records("venues")).toEqual(VENUES.given);
    expect(root.querySelector(".sole [data-testid=panel]")?.textContent).toBe("the barn");
  });
});

describe("a record whose file is made elsewhere", () => {
  it("says where, with a link to the page that makes it, in place of its file's state", async () => {
    const madeElsewhere: Collection["madeElsewhere"] = (instrument) => (instrument["id"] === "drum" ? { words: "Recorded with ", on: "lute" } : null);
    await open(contentWith({ instruments: { madeElsewhere } }), { kind: "record", collection: "instruments", id: "drum" });
    expect(root.querySelector(".made-elsewhere a")?.getAttribute("href")).toBe("#record/instruments/lute");
    expect(root.querySelector(".made-elsewhere a")?.textContent).toBe("Lute");
    expect(root.querySelector("[data-testid=made]")).toBeNull();
    app.go({ kind: "record", collection: "instruments", id: "lute" });
    expect(root.querySelector(".made-elsewhere")).toBeNull();
    expect(root.querySelector("[data-testid=made]")).not.toBeNull();
  });
});

describe("a reference that opens what it names", () => {
  it("has a link that follows the choice, and none while nothing is chosen", async () => {
    const opens = (field: Field): Field => (field.kind === "ref" && field.key === "signature" ? { ...field, opens: true, none: "None" } : field);
    const { schema } = BANDS_CONTENT().collections[0]!;
    await open(contentWith({ bands: { schema: { ...schema, fields: schema.fields.map(opens) } } }), LOUD);
    const link = root.querySelector<HTMLAnchorElement>(".opened-ref a")!;
    expect(link.getAttribute("href")).toBe("#record/instruments/drum");
    const pick = (id: string) => {
      const select = root.querySelector<HTMLSelectElement>(".opened-ref select")!;
      select.value = id;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    };
    pick("harp");
    expect(root.querySelector(".opened-ref a")!.getAttribute("href")).toBe("#record/instruments/harp");
    pick("");
    expect(root.querySelector<HTMLAnchorElement>(".opened-ref a")!.hidden).toBe(true);
  });
});

describe("a panel beside a record", () => {
  it("is told which item of a list was opened last, until another record is shown", async () => {
    let seen: PanelView | null = null;
    let told = 0;
    const panel = {
      collection: "bands",
      mount: (_host: HTMLElement, view: PanelView) => {
        seen = view;
        return view.onChange(() => told++);
      },
    };
    const { schema } = BANDS_CONTENT().collections[0]!;
    const folded = (field: Field): Field => (field.kind === "list" && field.key === "members" ? { ...field, layout: "folded" } : field);
    await open(contentWith({ bands: { schema: { ...schema, fields: schema.fields.map(folded) } } }, { panels: [panel] }), LOUD);
    const openedNow = () => seen!.openedItem("members");
    expect(openedNow()).toBeNull();
    root.querySelector<HTMLElement>('[data-item="bo"] > summary')!.click();
    expect(openedNow()).toBe("bo");
    expect(told).toBeGreaterThan(0);
    app.go({ kind: "record", collection: "bands", id: "quiet" });
    expect(openedNow()).toBeNull();
  });
});
