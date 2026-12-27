import { describe, expect, it } from "vitest";
import { comparisonColumns, comparisonRows } from "../../../admin/editor/comparison.ts";
import { isSafeId, slug, uniqueId } from "../../../admin/editor/ids.ts";
import { asArray, idOf, isJsonObject } from "../../../admin/editor/json.ts";
import type { Json, JsonObject } from "../../../admin/editor/json.ts";
import { getAt, setAt, setInRecord } from "../../../admin/editor/paths.ts";
import { fieldAt } from "../../../admin/editor/schema.ts";
import { BANDS_CONTENT, MemoryStore, bandsData, loadedWorkspace } from "./support.ts";

describe("paths", () => {
  const record = { a: { b: [1, { c: 2 }] } };

  it("reads through objects and lists, and gives nothing for a path that isn't there", () => {
    expect(getAt(record, ["a", "b", 1, "c"])).toBe(2);
    expect(getAt(record, ["a", "x", 0])).toBeUndefined();
    expect(getAt(record, ["a", 0])).toBeUndefined();
  });

  it("replaces one value and shares every other part", () => {
    const updated = setInRecord(record, ["a", "b", 1, "c"], 3);
    expect(getAt(updated, ["a", "b", 1, "c"])).toBe(3);
    expect(getAt(record, ["a", "b", 1, "c"])).toBe(2);
    expect(getAt(updated, ["a", "b", 0])).toBe(1);
  });

  it("makes the objects and lists a new value needs on its way", () => {
    expect(setAt(undefined, ["x", 1], true)).toEqual({ x: [undefined, true] });
  });

  it("refuses to turn a record into something else", () => {
    expect(() => setInRecord(record, [], 1)).toThrow(TypeError);
  });
});

describe("ids", () => {
  it("are plain slugs of names", () => {
    expect(slug("  Two-handed Sword! ")).toBe("two-handed-sword");
    expect(slug("Jörg's drum")).toBe("jorg-s-drum");
  });

  it("are made unique by a number, and never empty", () => {
    expect(uniqueId("Drum", ["drum", "drum-2"])).toBe("drum-3");
    expect(uniqueId("Lute", ["drum"])).toBe("lute");
    expect(uniqueId("!!!", [])).not.toBe("");
  });

  it("are safe as file names only when they are slugs", () => {
    expect(isSafeId("mad-megs-mob")).toBe(true);
    for (const unsafe of ["../x", "a/b", "A", "", "a--b", "-a"]) expect(isSafeId(unsafe)).toBe(false);
  });
});

describe("json helpers", () => {
  it("tell objects from lists and read ids", () => {
    expect(isJsonObject([])).toBe(false);
    expect(isJsonObject(null)).toBe(false);
    expect(asArray("x")).toEqual([]);
    expect(idOf({ id: 3 })).toBe("");
  });
});

describe("schema", () => {
  const bands = BANDS_CONTENT().collections[0]!.schema;

  it("finds a field by a dotted path, through lists and groups", () => {
    expect(fieldAt(bands, "members.pay.gig")?.kind).toBe("number");
    expect(fieldAt(bands, "name.nothing")).toBeUndefined();
    expect(fieldAt(bands, "missing")).toBeUndefined();
  });
});

describe("workspace", () => {
  it("knows what was edited since it was loaded", async () => {
    const { workspace } = await loadedWorkspace();
    expect(workspace.unsavedCount()).toBe(0);
    workspace.edit("bands", "loud", ["members", 0, "skill"], 9);
    expect(workspace.unsavedCount()).toBe(1);
    expect(getAt(workspace.record("bands", "loud"), ["members", 0, "skill"])).toBe(9);
    expect(workspace.isUnsaved("bands", workspace.record("bands", "quiet")!)).toBe(false);
  });

  it("tells its listeners of every change until they stop listening", async () => {
    const { workspace } = await loadedWorkspace();
    let calls = 0;
    const stop = workspace.onChange(() => (calls += 1));
    workspace.edit("bands", "loud", ["name"], "Louder");
    stop();
    workspace.edit("bands", "loud", ["name"], "Loudest");
    expect(calls).toBe(1);
  });

  it("saves only what changed, then has nothing unsaved", async () => {
    const { workspace, store } = await loadedWorkspace();
    workspace.edit("bands", "quiet", ["motto"], "Shh");
    const result = await workspace.save();
    expect(result).toEqual({ kind: "saved", count: 1 });
    expect(store.saves.map((save) => `${save.collectionId}/${idOf(save.record)}`)).toEqual(["bands/quiet"]);
    expect(workspace.unsavedCount()).toBe(0);
  });

  it("refuses to save content the game's check finds problems in", async () => {
    const { workspace, store } = await loadedWorkspace(BANDS_CONTENT({ problems: (content) => (content.get("bands")?.some((band) => band["name"] === "") ? ["a band needs a name"] : []) }));
    workspace.edit("bands", "loud", ["name"], "");
    const result = await workspace.save();
    expect(result.kind).toBe("refused");
    expect(store.saves).toHaveLength(0);
    expect(workspace.unsavedCount()).toBe(1);
  });

  it("keeps what it couldn't save as unsaved", async () => {
    const store = new MemoryStore(bandsData());
    const { workspace } = await loadedWorkspace(undefined, store);
    workspace.edit("bands", "loud", ["name"], "Louder");
    store.failWith = "disk full";
    const result = await workspace.save();
    expect(result).toEqual({ kind: "failed", error: "disk full" });
    expect(workspace.unsavedCount()).toBe(1);
  });

  it("has nothing unsaved once an edit is edited back, however its keys are ordered then", async () => {
    const { workspace } = await loadedWorkspace();
    const [ann] = asArray(workspace.record("bands", "loud")!["members"]) as readonly JsonObject[];
    workspace.edit("bands", "loud", ["members", 0, "skill"], 9);
    workspace.edit("bands", "loud", ["members", 0, "skill"], 7);
    workspace.edit("bands", "loud", ["members", 0], Object.fromEntries(Object.entries<Json>(ann!).reverse()));
    expect(workspace.unsavedCount()).toBe(0);
    workspace.edit("bands", "loud", ["songs"], []);
    expect(workspace.unsavedCount()).toBe(1);
  });

  it("discards every edit since the last save, and every record added, and brings them back until the next edit", async () => {
    const { workspace } = await loadedWorkspace();
    workspace.edit("bands", "quiet", ["motto"], "Shh");
    await workspace.save();
    const saved = workspace.snapshot();
    workspace.edit("bands", "quiet", ["motto"], "Hush");
    workspace.edit("bands", "loud", ["name"], "Louder");
    workspace.add("instruments", "Fiddle");
    const edited = workspace.snapshot();
    expect(workspace.canBringBack).toBe(false);
    workspace.discard();
    expect(workspace.snapshot()).toEqual(saved);
    expect(workspace.unsavedCount()).toBe(0);
    expect(workspace.canBringBack).toBe(true);
    workspace.bringBack();
    expect(workspace.snapshot()).toEqual(edited);
    expect(workspace.unsavedCount()).toBe(3);
    workspace.discard();
    workspace.edit("bands", "loud", ["name"], "Loudest");
    expect(workspace.canBringBack).toBe(false);
    workspace.bringBack();
    expect(workspace.unsavedCount()).toBe(1);
  });

  it("adds a record with an id of its own where the collection allows it, and only there", async () => {
    const { workspace } = await loadedWorkspace();
    const added = workspace.add("instruments", "Drum");
    expect(idOf(added)).toBe("drum-2");
    expect(workspace.records("instruments")).toContain(added);
    expect(workspace.unsavedCount()).toBe(1);
    expect(() => workspace.add("bands", "New")).toThrow();
    expect(workspace.records("nothing")).toEqual([]);
  });
});

describe("comparisons", () => {
  it("list every item of every record, in order", async () => {
    const { workspace } = await loadedWorkspace();
    const comparison = workspace.content.comparisons[0]!;
    expect(comparisonRows(workspace, comparison).map((row) => `${row.recordTitle}: ${row.item["name"] as string}`)).toEqual(["The Loud: Ann", "The Loud: Bo", "The Quiet: Cy"]);
  });

  it("sort by numbers and by words, either way", async () => {
    const { workspace } = await loadedWorkspace();
    const comparison = workspace.content.comparisons[0]!;
    const names = (column: string, descending: boolean) => comparisonRows(workspace, comparison, { column, descending }).map((row) => row.item["name"]);
    expect(names("skill", true)).toEqual(["Ann", "Cy", "Bo"]);
    expect(names("pay.gig", false)).toEqual(["Bo", "Cy", "Ann"]);
    expect(names("name", true)).toEqual(["Cy", "Bo", "Ann"]);
  });

  it("leave out columns the schema doesn't know, and know where each item sits", async () => {
    const { workspace } = await loadedWorkspace();
    const comparison = workspace.content.comparisons[0]!;
    expect(comparisonColumns(workspace, comparison).map((column) => column.key)).toEqual(["name", "skill", "pay.gig", "sings", "instruments", "role"]);
    expect(comparisonRows(workspace, comparison)[2]?.path).toEqual(["members", 0]);
  });

  it("call an item what its own schema names it by, and by its record where it has no such name", async () => {
    const content = BANDS_CONTENT();
    const nicknamed = {
      ...content,
      collections: content.collections.map((collection) => ({
        ...collection,
        schema: {
          ...collection.schema,
          fields: collection.schema.fields.map((field) => (field.kind === "list" && field.key === "members" ? { ...field, item: { ...field.item, titleKey: "nickname" } } : field)),
        },
      })),
    };
    const { workspace } = await loadedWorkspace(nicknamed);
    workspace.edit("bands", "loud", ["members", 0, "nickname"], "The Lungs");
    expect(comparisonRows(workspace, workspace.content.comparisons[0]!).map(({ itemTitle }) => itemTitle)).toEqual(["The Lungs", "The Loud", "The Quiet"]);
  });

  it("have nothing to show for a collection or list that isn't there", async () => {
    const { workspace } = await loadedWorkspace();
    expect(comparisonRows(workspace, { id: "x", label: "X", collection: "nothing", list: "members", columns: [] })).toEqual([]);
    expect(comparisonColumns(workspace, { id: "x", label: "X", collection: "bands", list: "songs", columns: ["name"] })).toEqual([]);
  });
});
