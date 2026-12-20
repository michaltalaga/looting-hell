// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { MemoryOpenSections } from "../../../admin/editor/openSections.ts";
import type { EditorContent, Field } from "../../../admin/editor/schema.ts";
import type { EditTarget } from "../../../admin/editor/view/editTarget.ts";
import { fieldsEditor } from "../../../admin/editor/view/fieldEditors.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { MemoryStore } from "./support.ts";

/** Cooks who carry tools: some tools are knives, with a blade's numbers; any tool may need a rest between uses. */
const BLADE: Field = {
  kind: "group",
  key: "blade",
  label: "Blade",
  tiles: true,
  optional: true,
  fields: [
    { kind: "number", key: "edge", label: "Edge", min: 1, max: 9 },
    { kind: "number", key: "reach", label: "Reach", min: 2, max: 9 },
  ],
};

const restNote = (tool: JsonObject) => (typeof tool["rest"] === "number" ? `rests ${tool["rest"]}` : undefined);

const COOKS: EditorContent = {
  title: "Kitchen",
  collections: [
    {
      id: "cooks",
      label: "Cooks",
      itemLabel: "cook",
      canAdd: true,
      schema: {
        titleKey: "name",
        fields: [
          { kind: "text", key: "name", label: "Name" },
          { kind: "group", key: "hands", label: "Hands", tiles: true, fields: [{ kind: "number", key: "speed", label: "Speed", min: 1, max: 9 }, { kind: "number", key: "care", label: "Care", min: 1, max: 9 }] },
          {
            kind: "refs",
            key: "tools",
            label: "Tools",
            collection: "tools",
            note: restNote,
            parts: [
              { label: "Knives", only: { key: "blade", has: true }, cards: "blade" },
              { label: "Other tools", only: { key: "blade", has: false } },
            ],
          },
        ],
        blank: (_existing, name) => ({ id: name, name }),
      },
    },
    { id: "tools", label: "Tools", itemLabel: "tool", canAdd: true, schema: { titleKey: "name", fields: [{ kind: "text", key: "name", label: "Name" }, BLADE], blank: (_existing, name) => ({ id: name, name }) } },
  ],
  comparisons: [],
  check: { problems: () => [] },
};

const data = (): Record<string, readonly JsonObject[]> => ({
  cooks: [{ id: "jo", name: "Jo", hands: { speed: 3, care: 5 }, tools: ["whisk", "cleaver", "ghost"] }],
  tools: [
    { id: "cleaver", name: "Cleaver", blade: { edge: 4, reach: 2 } },
    { id: "paring", name: "Paring knife", blade: { edge: 2, reach: 2 } },
    { id: "whisk", name: "Whisk", rest: 2 },
    { id: "ladle", name: "Ladle" },
  ],
});

let workspace: Workspace;
let redraws: number;

beforeEach(async () => {
  workspace = new Workspace(COOKS, new MemoryStore(data()));
  await workspace.load();
  redraws = 0;
});

const editorsOf = (collectionId: string, recordId: string): HTMLElement[] => {
  const target: EditTarget = { workspace, collectionId, recordId, redraw: () => redraws++, sections: new MemoryOpenSections() };
  return fieldsEditor(workspace.collection(collectionId)!.schema, target, []);
};
const page = (collectionId: string, recordId: string): HTMLElement => {
  const host = document.createElement("div");
  host.append(...editorsOf(collectionId, recordId));
  return host;
};
const typeInto = (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event("input"));
};
const pick = (select: HTMLSelectElement, value: string) => {
  select.value = value;
  select.dispatchEvent(new Event("change"));
};
const tools = () => workspace.record("cooks", "jo")?.["tools"];

describe("a group of numbers drawn as tiles", () => {
  it("shows each number as a tile under its label, and keeps what is typed in it", () => {
    const tiles = [...page("cooks", "jo").querySelectorAll<HTMLElement>("[data-group=hands] .stat-tile")];
    expect(tiles.map((tile) => tile.querySelector(".label")?.textContent)).toEqual(["Speed", "Care"]);
    typeInto(tiles[1]!.querySelector("input")!, "7");
    expect(workspace.record("cooks", "jo")?.["hands"]).toEqual({ speed: 3, care: 7 });
  });
});

describe("an optional group", () => {
  const box = (host: HTMLElement) => host.querySelector<HTMLInputElement>("[data-group=blade] legend input[type=checkbox]")!;

  it("is ticked and shows its numbers where the record has it", () => {
    const host = page("tools", "cleaver");
    expect(box(host).checked).toBe(true);
    expect(host.querySelectorAll("[data-group=blade] .stat-tile")).toHaveLength(2);
  });

  it("shows only its box where the record lacks it, and adds it at the lowest numbers when ticked", () => {
    const host = page("tools", "whisk");
    expect(box(host).checked).toBe(false);
    expect(host.querySelectorAll("[data-group=blade] .stat-tile")).toHaveLength(0);
    box(host).checked = true;
    box(host).dispatchEvent(new Event("change"));
    expect(workspace.record("tools", "whisk")?.["blade"]).toEqual({ edge: 1, reach: 2 });
    expect(redraws).toBe(1);
  });

  it("is taken out of the record when unticked, the rest of the record kept", () => {
    const host = page("tools", "cleaver");
    box(host).checked = false;
    box(host).dispatchEvent(new Event("change"));
    expect(workspace.record("tools", "cleaver")).toEqual({ id: "cleaver", name: "Cleaver" });
  });
});

describe("a field of references in parts", () => {
  it("each show only their own records: knives as cards with their numbers, the rest as chips with their notes", () => {
    const host = page("cooks", "jo");
    const cards = [...host.querySelectorAll<HTMLElement>(".ref-card")];
    expect(cards.map((card) => card.dataset["ref"])).toEqual(["cleaver"]);
    expect([...cards[0]!.querySelectorAll(".stat-tile .value")].map((value) => value.textContent)).toEqual(["4", "2"]);
    expect(cards[0]!.querySelector("a")?.getAttribute("href")).toBe("#record/tools/cleaver");
    const chips = [...host.querySelectorAll<HTMLElement>(".chip")];
    expect(chips.map((chip) => chip.firstChild?.textContent)).toEqual(["Whisk", "ghost (missing)"]);
    expect(chips[0]!.querySelector(".chip-note")?.textContent).toBe("rests 2");
  });

  it("each offer only their own records to add, and add to the shared list", () => {
    const [knives, others] = [...page("cooks", "jo").querySelectorAll<HTMLSelectElement>("select")];
    expect([...knives!.options].map((option) => option.value)).toEqual(["", "paring"]);
    expect([...others!.options].map((option) => option.value)).toEqual(["", "ladle"]);
    pick(knives!, "paring");
    expect(tools()).toEqual(["whisk", "cleaver", "ghost", "paring"]);
  });

  it("take out only the record whose button was pressed, keeping the other field's", () => {
    page("cooks", "jo").querySelector<HTMLButtonElement>(".ref-card button")!.click();
    expect(tools()).toEqual(["whisk", "ghost"]);
    expect(redraws).toBe(1);
  });

  it("take nothing out when their title is clicked", () => {
    const host = page("cooks", "jo");
    for (const title of host.querySelectorAll<HTMLElement>(".chips-field > .label")) title.click();
    expect(tools()).toEqual(["whisk", "cleaver", "ghost"]);
  });
});
