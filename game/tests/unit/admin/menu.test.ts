import { describe, expect, it } from "vitest";
import { idOf } from "../../../admin/editor/json.ts";
import { branchesTo, hasUnsaved, menuTree, searched } from "../../../admin/editor/menu.ts";
import type { MenuBranch, MenuEntry, MenuNode } from "../../../admin/editor/menu.ts";
import type { FactoryGrid } from "../../../admin/editor/grids.ts";
import type { ContentSnapshot } from "../../../admin/editor/schema.ts";
import { BANDS_CONTENT, bandsData } from "./support.ts";

const TOURS: FactoryGrid = { id: "tours", label: "Tours", rowLabel: "Band", columnLabel: "Instrument", rows: () => [], columns: () => [], cellFrom: () => null };

/** Bands on their own, instruments split into those of a family and the rest, by family. */
const MENU: readonly MenuEntry[] = [
  { kind: "group", label: "Music", openAtFirst: true, entries: [{ kind: "records", collection: "bands", inline: true }, { kind: "grid", id: "tours" }] },
  {
    kind: "group",
    label: "Things",
    entries: [
      { kind: "records", collection: "instruments", by: { key: "family", groups: [{ value: "strings", label: "With strings" }, { value: "brass", label: "Brass" }] } },
      { kind: "records", collection: "instruments", label: "Bought", itemLabel: "bought one", only: { key: "price", has: true } },
    ],
  },
];

function tree(menu: readonly MenuEntry[] | undefined, unsaved: readonly string[] = [], grids: readonly FactoryGrid[] = [TOURS]): MenuNode[] {
  const records: ContentSnapshot = new Map(Object.entries({ ...bandsData(), instruments: [...bandsData()["instruments"]!, { id: "fiddle", name: "Fiddle", family: "strings", price: 5 }] }));
  return menuTree({ content: { ...BANDS_CONTENT(), menu }, records, grids, isUnsaved: (_collection, record) => unsaved.includes(idOf(record)) });
}

/** The menu as nested names. */
type Names = string | [string, ...Names[]];
const namesOf = (nodes: readonly MenuNode[]): Names[] => nodes.map((node) => (node.kind === "leaf" ? node.label : [node.label, ...namesOf(node.nodes)]));
const branch = (nodes: readonly MenuNode[], ...labels: string[]): MenuBranch => {
  const [label, ...rest] = labels;
  const found = nodes.find((node): node is MenuBranch => node.kind === "branch" && node.label === label);
  if (!found) throw new Error(`No branch ${label ?? ""}`);
  return rest.length > 0 ? branch(found.nodes, ...rest) : found;
};

describe("the menu", () => {
  it("stands as its provider arranged it, records by name, and lists what that leaves out at the end", () => {
    expect(namesOf(tree(MENU))).toEqual([
      ["Music", "The Loud", "The Quiet", "Tours"],
      ["Things", ["Instruments", ["With strings", "Fiddle", "Harp", "Lute"], "Drum"], ["Bought", "Fiddle"]],
      "Members side by side",
      ["Styles", "Folk", "Rock"],
    ]);
  });

  it("lists everything where nobody arranged it", () => {
    expect(namesOf(tree(undefined)).map((name) => (typeof name === "string" ? name : name[0]))).toEqual(["Members side by side", "Tours", "Bands", "Instruments", "Styles"]);
  });

  it("has no line for a grid that nothing can make", () => {
    expect(JSON.stringify(namesOf(tree(MENU, [], [])))).not.toContain("Tours");
  });

  it("counts records, and adds one only where the collection takes new ones, among all of them rather than in a part", () => {
    const things = branch(tree(MENU), "Things");
    expect(branch(things.nodes, "Instruments")).toMatchObject({ count: 4, adds: { collection: "instruments" } });
    expect(branch(things.nodes, "Instruments", "With strings")).toMatchObject({ count: 3, adds: null });
    expect(branch(things.nodes, "Bought")).toMatchObject({ count: 1, adds: { itemLabel: "bought one" } });
    expect(branch(tree(MENU), "Styles").adds).toBeNull();
  });

  it("knows which branches lead to a place, and which hold something unsaved", () => {
    const nodes = tree(MENU, ["harp"]);
    expect(branchesTo(nodes, (place) => place.kind === "record" && place.id === "harp").map((node) => node.label)).toEqual(["Things", "Instruments", "With strings"]);
    expect(branchesTo(nodes, () => false)).toEqual([]);
    expect(nodes.filter(hasUnsaved).map((node) => node.label)).toEqual(["Things"]);
  });
});

describe("a search of the menu", () => {
  it("keeps only the lines whose names hold the words, whatever their case, with the branches that lead there", () => {
    expect(namesOf(searched(tree(MENU), "LU"))).toEqual([["Things", ["Instruments", ["With strings", "Lute"]]]]);
    expect(searched(tree(MENU), "tuba")).toEqual([]);
  });

  it("keeps a whole branch found by its own name, shut, and opens those that lead to a line", () => {
    const [things] = searched(tree(MENU), "with strings");
    const strings = branch([things!], "Things", "Instruments", "With strings");
    expect(namesOf(strings.nodes)).toEqual(["Fiddle", "Harp", "Lute"]);
    expect([things, strings].map((node) => node?.kind === "branch" && node.openAtFirst)).toEqual([true, false]);
  });

  it("finds a line by what stands after its name too, where the menu says there is something", () => {
    const instruments = { kind: "records", collection: "instruments" } as const;
    expect(namesOf(searched(tree([{ ...instruments, detail: "family" }]), "percussion"))).toEqual([["Instruments", "Drum"]]);
    expect(searched(tree([instruments]), "percussion")).toEqual([]);
  });

  it("for nothing is the whole menu", () => {
    expect(searched(tree(MENU), "  ")).toEqual(tree(MENU));
  });
});
