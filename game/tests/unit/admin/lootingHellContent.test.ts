import { dirname, resolve } from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { comparisonColumns } from "../../../admin/editor/comparison.ts";
import { asArray, isJsonObject } from "../../../admin/editor/json.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { RecordSchema } from "../../../admin/editor/schema.ts";
import { readRecords } from "../../../admin/editor/server/contentFiles.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { lootingHellContent } from "../../../admin/lootingHell/content.ts";
import { lootingHellFiles } from "../../../admin/lootingHell/contentFiles.ts";
import { kitDesign } from "../../../admin/lootingHell/fighters/kit/kitDesign.ts";
import { QUATERNIUS_KIT } from "../../../admin/lootingHell/fighters/kit/quaterniusKit.ts";
import { themeCheck } from "../../../admin/lootingHell/themeCheck.ts";
import type { StatDefinition } from "../../../src/domain/model/stats.ts";
import { EffectRegistry } from "../../../src/rules/effects/effectRegistry.ts";
import { STANDARD_EFFECT_HANDLERS } from "../../../src/rules/effects/handlers.ts";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset.ts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme.ts";
import { MemoryStore } from "./support.ts";

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const ruleset = standardRuleset();
const check = themeCheck(LOOTING_HELL, ruleset, new EffectRegistry(STANDARD_EFFECT_HANDLERS));
const fighters = kitDesign(QUATERNIUS_KIT);
const content = lootingHellContent(ruleset.stats, check, fighters, []);

/** The game's real content files, as the editor reads them. */
async function realFiles(): Promise<Record<string, JsonObject[]>> {
  const entries = await Promise.all(lootingHellFiles(GAME).map(async (files) => [files.id, await readRecords(files)] as const));
  return Object.fromEntries(entries);
}

async function workspaceOnRealFiles(): Promise<Workspace> {
  const workspace = new Workspace(content, new MemoryStore(await realFiles()));
  await workspace.load();
  return workspace;
}

/** Every key a record holds must have a field in the editor, so nothing in the files is out of its reach. */
function keysWithoutFields(record: JsonObject, schema: RecordSchema): string[] {
  return Object.keys(record).flatMap((key) => {
    const field = schema.fields.find((candidate) => candidate.key === key);
    if (!field) return [key];
    if (field.kind !== "list") return [];
    return asArray(record[key])
      .filter(isJsonObject)
      .flatMap((item) => keysWithoutFields(item, field.item).map((inner) => `${key}.${inner}`));
  });
}

describe("Looting Hell's content in the editor", () => {
  it("is read from the files the theme is built from", async () => {
    for (const files of lootingHellFiles(GAME)) expect(existsSync(files.path), files.path).toBe(true);
    const workspace = await workspaceOnRealFiles();
    expect(workspace.records("warbands").map((record) => record["id"])).toEqual(expect.arrayContaining(LOOTING_HELL.warbandTypes.map((type) => type.id)));
    expect(workspace.records("equipment")).toEqual(LOOTING_HELL.equipment);
  });

  it("passes the game's own check as it is", async () => {
    expect((await workspaceOnRealFiles()).problems()).toEqual([]);
  });

  it("has a field for everything the files hold", async () => {
    const files = await realFiles();
    for (const collection of content.collections) {
      for (const record of files[collection.id] ?? []) expect(keysWithoutFields(record, collection.schema), `${collection.id}/${record["id"] as string}`).toEqual([]);
    }
  });

  it("takes its stats from the ruleset, so another ruleset gets other fields and columns", async () => {
    const stats: StatDefinition[] = [{ id: "nerve", label: "Nerve", min: 0, max: 3 }];
    const other = lootingHellContent(stats, { problems: () => [] }, fighters, []);
    const workspace = new Workspace(other, new MemoryStore({}));
    expect(comparisonColumns(workspace, other.comparisons[0]!).map((column) => column.key)).toContain("stats.nerve");
    expect(comparisonColumns(workspace, other.comparisons[0]!).map((column) => column.key)).not.toContain("stats.move");
  });

  it("accepts a new fighter type as soon as it is named, but not a starting fighter without a type", async () => {
    const workspace = await workspaceOnRealFiles();
    const warbands = content.collections.find((collection) => collection.id === "warbands")!;
    const recruits = warbands.schema.fields.find((field) => field.key === "recruits");
    const roster = warbands.schema.fields.find((field) => field.key === "startingRoster");
    if (recruits?.kind !== "list" || roster?.kind !== "list") throw new Error("Warbands lost their lists");
    const mob = workspace.record("warbands", "mad-megs-mob")!;
    const types = asArray(mob["recruits"]).filter(isJsonObject);
    const added = recruits.item.blank(types, "Rioter");
    expect(added["id"]).toBe("rioter-2");
    workspace.edit("warbands", "mad-megs-mob", ["recruits"], [...types, added]);
    expect(workspace.problems()).toEqual([]);
    workspace.edit("warbands", "mad-megs-mob", ["startingRoster"], [...asArray(mob["startingRoster"]), roster.item.blank([], "Nobody")]);
    expect(workspace.problems()).toHaveLength(1);
  });

  it("finds the problem when a fighter type the starting roster uses is removed, or an item that is carried", async () => {
    const workspace = await workspaceOnRealFiles();
    workspace.edit("warbands", "landsknechts", ["recruits"], []);
    expect(workspace.problems().length).toBeGreaterThan(0);
    const fresh = await workspaceOnRealFiles();
    fresh.edit("warbands", "landsknechts", ["recruits", 0, "equipment"], ["no-such-thing"]);
    expect(fresh.problems()).toHaveLength(1);
  });

  it("gives a warband its art: concept art first and big, the rest folded under Advanced, and concept art drafted only from a prompt", async () => {
    const workspace = await workspaceOnRealFiles();
    const warbands = workspace.collection("warbands")!;
    const [first] = warbands.schema.fields;
    expect(first).toMatchObject({ key: "conceptArt", cover: true });
    expect(warbands.schema.fields.filter((field) => !field.advanced && field.kind !== "list" && !(field.kind === "texts" && field.folded)).map((field) => field.key)).toEqual(["conceptArt"]);
    expect(warbands.schema.fields.find((field) => field.kind === "colors")).toMatchObject({ fromPicture: { key: "conceptArt" } });
    expect(warbands.drafts?.field).toBe("conceptArt");
    expect(warbands.drafts?.draftFrom({ prompt: " " })).toHaveProperty("cannot");
    expect(warbands.drafts?.draftFrom({ prompt: " a mob " })).toEqual({ from: { prompt: "a mob" } });
    expect(warbands.schema.blank([], "Friars")).toMatchObject({ conceptArt: null, palette: [], styleWords: [] });
    expect(workspace.content.collections.map((collection) => collection.id)).not.toContain("art-themes");
  });

  it("lets new equipment and abilities be added, but not warbands, which need a line in the theme", async () => {
    const workspace = await workspaceOnRealFiles();
    expect(workspace.add("equipment", "Pike")).toEqual({ id: "pike", name: "Pike" });
    expect(workspace.add("abilities", "Riot")).toMatchObject({ id: "riot-2", name: "Riot" });
    expect(() => workspace.add("warbands", "Friars")).toThrow();
    const warbands = content.collections.find((collection) => collection.id === "warbands")!;
    expect(warbands.schema.blank([], "Friars")).toMatchObject({ id: "friars", name: "Friars" });
    expect(workspace.problems()).toEqual([]);
  });
});
