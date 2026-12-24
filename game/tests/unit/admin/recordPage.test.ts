// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CellState, FactoryGrid, GridCells } from "../../../admin/editor/grids.ts";
import { idOf } from "../../../admin/editor/json.ts";
import type { Json } from "../../../admin/editor/json.ts";
import type { MadeFiles } from "../../../admin/editor/madeFiles.ts";
import { MemoryOpenSections } from "../../../admin/editor/openSections.ts";
import { getAt } from "../../../admin/editor/paths.ts";
import type { Collection, EditorContent, Field, ListField, RecordPanel } from "../../../admin/editor/schema.ts";
import { EditorApp } from "../../../admin/editor/view/editorApp.ts";
import type { Place } from "../../../admin/editor/view/editorApp.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { BANDS_CONTENT, MemoryStore, bandsData } from "./support.ts";

/** Each band's members' outfits, shown on the members, and its poster, on a tab of its own. */
const grid = (id: string, label: string, more: Partial<FactoryGrid>): FactoryGrid => ({
  id,
  label,
  rowLabel: "Band",
  columnLabel: "Piece",
  rowsOnRecords: { collection: "bands", label },
  rows: (content) => (content.get("bands") ?? []).map((band) => ({ id: idOf(band), label: idOf(band) })),
  columns: () => [{ id: "ann", label: "Ann" }, { id: "bo", label: "Bo" }],
  cellFrom: (_content, row, column) => ({ from: { row, column } }),
  ...more,
});
const OUTFITS = grid("outfits", "Outfits", { cellsOnItems: { list: "members", label: "Outfit" } });
const POSTERS = grid("posters", "Posters", { columns: () => [{ id: "front", label: "Front" }] });

const TABS: Collection["tabs"] = [
  { label: "People", fields: ["members"], grids: ["outfits"] },
  { label: "Posters", grids: ["posters"] },
  { label: "Rest" },
];

/** Items that no name tells apart: each named by an instrument, or by nothing but a number. */
const RENTALS: Field = { kind: "list", key: "rentals", label: "Rentals", itemLabel: "rental", layout: "rows", item: { titleKey: "instrument", fields: [{ kind: "ref", key: "instrument", label: "Instrument", collection: "instruments" }, { kind: "group", key: "days", label: "Days", fields: [{ kind: "number", key: "from", label: "From", min: 1, max: 31 }] }], blank: (_existing, instrument) => ({ instrument, days: { from: 1 } }) } };
const BREAKS: Field = { kind: "list", key: "breaks", label: "Breaks", itemLabel: "break", layout: "rows", item: { titleKey: "minutes", fields: [{ kind: "number", key: "minutes", label: "Minutes", min: 1, max: 60 }], blank: () => ({ minutes: 10 }) } };

/** What a test changes of the bands' page: its tabs, and what is drawn on it. */
interface Laid {
  readonly tabs?: Collection["tabs"];
  readonly panels?: readonly RecordPanel[];
}

/** The bands' content with the band's page in tabs, its members folded to lines, its line-up as rows; an instrument's sources stand with its sound sample. */
function content({ tabs = TABS, panels = [] }: Laid = {}): EditorContent {
  const layout = (field: Field): Field => {
    if (field.kind !== "list") return field;
    const laidOut: Partial<ListField> = field.key === "members" ? { layout: "folded", brief: (member) => `skill ${JSON.stringify(member["skill"])}` } : { layout: "rows" };
    return { ...field, ...laidOut };
  };
  const collections = BANDS_CONTENT().collections.map((collection): Collection => {
    if (collection.id === "bands") return { ...collection, tabs, schema: { ...collection.schema, fields: [...collection.schema.fields.map(layout), RENTALS, BREAKS] } };
    if (collection.id === "instruments") return { ...collection, drafts: undefined, schema: { ...collection.schema, fields: collection.schema.fields.map((field): Field => (field.key === "source" ? { ...field, beside: "made" } : field)) } };
    return collection;
  });
  return { ...BANDS_CONTENT(), collections, panels, grids: [OUTFITS, POSTERS] };
}

/** Cells of which only Bo's outfit was made. */
const cells = {
  madeFrom: (gridId: string) => Promise.resolve(gridId === "outfits" ? { loud: { bo: { row: "loud", column: "bo" } } } : {}),
  previewUrl: (gridId: string, row: string, column: string) => `/grids/${gridId}/${row}/${column}/preview`,
  modelUrl: () => "",
  stepUrls: () => Promise.resolve([]),
  versions: () => Promise.resolve([]),
} as unknown as GridCells;

/** Made files of which only the drum's was made. */
const made: MadeFiles = {
  madeFrom: () => Promise.resolve(new Map<string, Json>([["drum", { name: "Drum" }]])),
  make: () => Promise.resolve({ made: true }),
  fileUrl: () => "",
};

let root: HTMLElement;
let workspace: Workspace;
let app: EditorApp;
let sections: MemoryOpenSections;
let unmount: () => void;

async function open(at: Place, laid?: Laid): Promise<void> {
  let place: Place | null = at;
  workspace = new Workspace(content(laid), new MemoryStore(bandsData()));
  await workspace.load();
  sections = new MemoryOpenSections();
  app = new EditorApp(workspace, { get: () => place, set: (next) => (place = next) }, { sections, grids: cells, made });
  await app.readMadeFiles();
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

const LOUD: Place = { kind: "record", collection: "bands", id: "loud" };
const tab = (label: string) => [...root.querySelectorAll<HTMLButtonElement>("[role=tab]")].find((button) => button.textContent?.startsWith(label))!;
const panel = (label: string) => root.querySelector<HTMLElement>(`[role=tabpanel][aria-label="${label}"]`)!;
const shownPanels = () => [...root.querySelectorAll<HTMLElement>("[role=tabpanel]")].filter((one) => !one.hidden).map((one) => one.getAttribute("aria-label"));
const labelled = <E extends HTMLElement = HTMLInputElement>(label: string) => root.querySelector<E>(`[aria-label="${label}"]`)!;
const loud = (...path: (string | number)[]) => getAt(workspace.record("bands", "loud"), path);

describe("a record's page in tabs", () => {
  it("shows one tab at a time, each with what it names and the last with the rest, and stays on the one chosen", async () => {
    await open(LOUD);
    expect(shownPanels()).toEqual(["People"]);
    expect(panel("People").textContent).toContain("Members");
    expect(panel("Rest").textContent).toContain("Motto");
    expect(panel("Rest").textContent).toContain("Line-up");
    expect(panel("People").textContent).not.toContain("Motto");
    tab("Rest").click();
    expect(shownPanels()).toEqual(["Rest"]);
    app.go({ kind: "record", collection: "bands", id: "quiet" });
    expect(shownPanels()).toEqual(["Rest"]);
  });

  it("says on a tab how much is still to be made there", async () => {
    await open(LOUD);
    expect(tab("People").querySelector(".to-make")?.textContent).toContain("1");
    expect(tab("Posters").querySelector(".to-make")?.textContent).toContain("1");
    expect(tab("Rest").querySelector(".to-make")?.textContent).toBe("");
  });

  it("folds a row whose cells its items show, and opens one a tab is there for", async () => {
    await open(LOUD);
    expect(panel("People").querySelector("[data-grid-row]")).toBeInstanceOf(HTMLDetailsElement);
    expect(panel("Posters").querySelector("[data-grid-row]")).not.toBeInstanceOf(HTMLDetailsElement);
    expect(panel("Posters").querySelector("[data-cell='loud/front']")).not.toBeNull();
  });

  it("shows a panel that has a tab to itself without a fold, drawn only while its tab is the one shown", async () => {
    const drawn: string[] = [];
    const together: RecordPanel = { collection: "bands", section: "Together", mount: (_host, view) => (drawn.push(`draws ${view.recordId}`), () => drawn.push("stops")) };
    await open(LOUD, { tabs: [{ label: "All", sections: ["Together"] }, ...TABS], panels: [together] });
    expect(panel("All").querySelector("[data-panel-section='Together']")).not.toBeNull();
    expect(panel("All").querySelector("details")).toBeNull();
    expect(drawn).toEqual(["draws loud"]);
    tab("People").click();
    expect(drawn).toEqual(["draws loud", "stops"]);
    tab("All").click();
    expect(drawn).toEqual(["draws loud", "stops", "draws loud"]);
  });

  it("turns to the tab that holds what a button elsewhere leads to", async () => {
    await open(LOUD);
    tab("Rest").click();
    labelled("Outfit of Bo is not right").click();
    expect(shownPanels()).toEqual(["People"]);
  });
});

describe("items folded to a line each", () => {
  const item = (id: string) => root.querySelector<HTMLDetailsElement>(`details[data-item="${id}"]`)!;
  const stateOn = (id: string): CellState | undefined => item(id).querySelector("summary .cell-state")?.classList.item(1) as CellState | undefined;

  it("show a name, a few words and what was made for them, and open into their fields", async () => {
    await open(LOUD);
    expect([item("ann").open, item("bo").open]).toEqual([false, false]);
    expect(item("ann").querySelector("summary h4")?.textContent).toBe("Ann");
    expect(item("ann").querySelector(".item-brief")?.textContent).toBe("skill 7");
    expect([stateOn("ann"), stateOn("bo")]).toEqual(["missing", undefined]);
    expect(item("bo").querySelector("summary img")?.getAttribute("src")).toContain("/grids/outfits/loud/bo/preview");
    expect(item("ann").querySelector(".item-fields")?.textContent).toContain("Skill");
  });

  it("keep their few words true as they are edited, and stay open when the page is drawn again", async () => {
    await open(LOUD);
    item("ann").open = true;
    item("ann").dispatchEvent(new Event("toggle"));
    workspace.edit("bands", "loud", ["members", 0, "skill"], 9);
    expect(item("ann").querySelector(".item-brief")?.textContent).toBe("skill 9");
    labelled("Remove Bo").click();
    expect(loud("members")).toHaveLength(1);
    expect(item("ann").open).toBe(true);
  });
});

describe("items as rows of a table", () => {
  it("have a column for each value, edited in place, and are added and taken out", async () => {
    await open(LOUD);
    const rows = () => [...panel("Rest").querySelectorAll<HTMLElement>(".item-rows tbody tr")];
    expect([...panel("Rest").querySelectorAll(".item-rows th")].map((heading) => heading.textContent)).toEqual(["Name", "Member", ""]);
    const member = labelled<HTMLSelectElement>("Member of Opener");
    member.value = "bo";
    member.dispatchEvent(new Event("change"));
    expect(loud("lineup", 0, "memberId")).toBe("bo");
    labelled("Name of the new slot").value = "Encore";
    labelled("Add the new slot").click();
    expect(rows()).toHaveLength(2);
    labelled("Remove Opener").click();
    expect(rows()).toHaveLength(1);
    expect(loud("lineup", 0, "name")).toBe("Encore");
  });
});

describe("items without a name of their own", () => {
  it("are added by picking what names them, and called by its name", async () => {
    await open(LOUD);
    const adder = labelled<HTMLSelectElement>("Add rental");
    expect([...adder.options].slice(1).map((option) => option.textContent)).toEqual(["Drum", "Harp", "Lute"]);
    adder.value = "harp";
    adder.dispatchEvent(new Event("change"));
    expect(loud("rentals")).toEqual([{ instrument: "harp", days: { from: 1 } }]);
    const from = labelled("From of Harp");
    from.value = "7";
    from.dispatchEvent(new Event("input"));
    expect(loud("rentals", 0, "days", "from")).toBe(7);
    labelled("Remove Harp").click();
    expect(loud("rentals")).toEqual([]);
  });

  it("are added with one press where only a number tells them apart, and called by their place", async () => {
    await open(LOUD);
    const add = () => [...root.querySelectorAll("button")].find((button) => button.textContent === "Add break")!.click();
    add();
    add();
    expect(loud("breaks")).toHaveLength(2);
    expect(labelled("Minutes of break 2")).not.toBeNull();
  });
});

describe("the file made from a record", () => {
  const how = () => root.querySelector<HTMLDetailsElement>(".made-box details.made-from");

  it("stands under the record's fields with what it is made from, folded away once it is made", async () => {
    await open({ kind: "record", collection: "instruments", id: "drum" });
    expect(how()?.open).toBe(false);
    expect(how()?.textContent).toContain("Source");
    expect(root.querySelector(".view > .record-fields")?.textContent).not.toContain("Source");
  });

  it("shows what it is made from at once while there is none", async () => {
    await open({ kind: "record", collection: "instruments", id: "lute" });
    expect(how()?.open).toBe(true);
  });
});
