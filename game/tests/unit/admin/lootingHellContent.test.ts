import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { comparisonColumns } from "../../../admin/editor/comparison.ts";
import { asArray, idOf, isJsonObject, objectAt } from "../../../admin/editor/json.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import { menuTree } from "../../../admin/editor/menu.ts";
import type { MenuLeaf, MenuNode } from "../../../admin/editor/menu.ts";
import { placeToHash } from "../../../admin/editor/places.ts";
import { isPutAway, isShown } from "../../../admin/editor/schema.ts";
import type { RecordSchema } from "../../../admin/editor/schema.ts";
import { readRecords } from "../../../admin/editor/server/contentFiles.ts";
import { Workspace } from "../../../admin/editor/workspace.ts";
import { lootingHellContent } from "../../../admin/lootingHell/content.ts";
import { lootingHellFiles } from "../../../admin/lootingHell/contentFiles.ts";
import { drawnDesign } from "../../../admin/lootingHell/fighters/drawn/drawnDesign.ts";
import { kitDesign } from "../../../admin/lootingHell/fighters/kit/kitDesign.ts";
import { QUATERNIUS_KIT } from "../../../admin/lootingHell/fighters/kit/quaterniusKit.ts";
import { TERRAINS } from "../../../admin/lootingHell/terrain/terrains.ts";
import { figuresIn } from "../../../admin/lootingHell/wardrobe/figures.ts";
import { themeCheck } from "../../../admin/lootingHell/themeCheck.ts";
import { problemsOfBattlefield } from "../../../src/composition/battlefieldProviders.ts";
import type { StatDefinition } from "../../../src/domain/model/stats.ts";
import { EffectRegistry } from "../../../src/rules/effects/effectRegistry.ts";
import { STANDARD_EFFECT_HANDLERS } from "../../../src/rules/effects/handlers.ts";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset.ts";
import { withEconomy } from "../../../src/themes/lootingHell/economy.ts";
import { warbandOf } from "../../../src/themes/lootingHell/figures.ts";
import type { WarbandFile } from "../../../src/themes/lootingHell/figures.ts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme.ts";
import { MemoryStore } from "./support.ts";
import { GAME } from "../support/publicFiles.ts";

const ruleset = standardRuleset();
const check = themeCheck(LOOTING_HELL, ruleset, new EffectRegistry(STANDARD_EFFECT_HANDLERS), problemsOfBattlefield);
/** The way of making fighters the editor uses, as its composition root picks it. */
const fighters = drawnDesign();
const content = lootingHellContent(ruleset, check, fighters, []);
/** Fields of a way of making fighters not in use: their values stay in the files, for when it is put back. */
const RESTING_FIELDS = new Set(kitDesign(QUATERNIUS_KIT).fighterFields.map((field) => `recruits.${field.key}`));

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
      for (const record of files[collection.id] ?? []) expect(keysWithoutFields(record, collection.schema).filter((key) => !RESTING_FIELDS.has(key)), `${collection.id}/${record["id"] as string}`).toEqual([]);
    }
  });

  it("asks for a story only of what a band keeps, and the game takes a relic added there, with its story or none yet", async () => {
    const workspace = await workspaceOnRealFiles();
    const loot = content.collections.find(({ id }) => id === "loot")!;
    const story = loot.schema.fields.find(({ key }) => key === "story")!;
    const added = idOf(workspace.add("loot", "Hat of St. Denis"));
    const asked = () => isShown(story, { holder: workspace.record("loot", added), fields: loot.schema.fields });
    expect(asked()).toBe(false);
    workspace.edit("loot", added, ["kept"], true);
    expect(asked()).toBe(true);
    expect(workspace.problems()).toEqual([]);
    workspace.edit("loot", added, ["story"], "He carried his head, and had no use for it.");
    expect(workspace.problems()).toEqual([]);
    workspace.edit("loot", added, ["kept"], false);
    expect(asked()).toBe(false);
  });

  it("takes its stats from the ruleset, so another ruleset gets other fields and columns", async () => {
    const stats: StatDefinition[] = [{ id: "nerve", label: "Nerve", min: 0, max: 3 }];
    const other = lootingHellContent({ stats, weaponStats: [], armourStats: [], ordinary: { nerve: 1 }, pricing: ruleset.pricing, injuries: [], traits: [] }, { problems: () => [] }, fighters, []);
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

  it("lets any fighter type be deleted that no starting fighter is of, and the game takes the warband as it is then", async () => {
    const workspace = await workspaceOnRealFiles();
    for (const warband of workspace.records("warbands")) {
      const id = idOf(warband);
      const types = asArray(warband["recruits"]).filter(isJsonObject);
      for (const kept of types) {
        workspace.edit("warbands", id, ["startingRoster"], []);
        workspace.edit("warbands", id, ["recruits"], [kept]);
        expect(workspace.problems(), `${id} with ${idOf(kept)} alone`).toEqual([]);
        const inGame = withEconomy(warbandOf(workspace.record("warbands", id) as unknown as WarbandFile));
        expect(inGame.recruits.map((recruit) => recruit.id)).toEqual([idOf(kept)]);
      }
      workspace.discard();
    }
  });

  it("finds the problem when a fighter type the starting roster uses is removed, or an item that is carried", async () => {
    const workspace = await workspaceOnRealFiles();
    workspace.edit("warbands", "landsknechts", ["recruits"], []);
    expect(workspace.problems().length).toBeGreaterThan(0);
    const fresh = await workspaceOnRealFiles();
    fresh.edit("warbands", "landsknechts", ["recruits", 0, "equipment"], ["no-such-thing"]);
    expect(fresh.problems()).toHaveLength(1);
  });

  it("finds a fighter type that wears what there isn't, and a villager who holds it", async () => {
    const workspace = await workspaceOnRealFiles();
    expect(workspace.problems()).toEqual([]);
    workspace.edit("warbands", "landsknechts", ["recruits", 0, "figure", "clothes", "feet"], "slippers");
    workspace.edit("villagers", "smith", ["figure", "hands", "right"], "teacup");
    expect(workspace.problems()).toHaveLength(2);
  });

  it("finds what the game can't make a battlefield of, by the game's own check: a prop there isn't, a count that can't be, a house without its door", async () => {
    const workspace = await workspaceOnRealFiles();
    const rules = TERRAINS.schema.fields.find((field) => field.key === "props");
    if (rules?.kind !== "list") throw new Error("Terrain types lost their prop rules");
    const [terrain] = workspace.records("terrains");
    const added = rules.item.blank([], idOf(workspace.records("props")[0]!));
    const withRules = (...more: JsonObject[]) => workspace.edit("terrains", idOf(terrain!), ["props"], [...asArray(terrain!["props"]), ...more]);
    withRules(added);
    expect(workspace.problems()).toEqual([]);
    withRules(rules.item.blank([], "no-such-prop"), { ...added, count: { min: 3, max: 2 } });
    expect(workspace.problems()).toHaveLength(2);
    workspace.discard();
    const house = workspace.records("props").find((prop) => isJsonObject(prop["house"]));
    workspace.edit("props", idOf(house!), ["house", "door"], "no-such-door");
    expect(workspace.problems()).toHaveLength(1);
  });

  it("keeps what fighters hold and wear of their gear once, as what they carry: nothing of it stands with their looks", async () => {
    const workspace = await workspaceOnRealFiles();
    const worn = workspace.records("equipment").map((item) => item["worn"]).filter((piece) => piece !== undefined);
    expect(worn).toContain("breastplate");
    for (const recruit of workspace.records("warbands").flatMap((warband) => asArray(warband["recruits"]).filter(isJsonObject))) {
      const figure = objectAt(recruit, "figure");
      expect(figure, idOf(recruit)).not.toHaveProperty("hands");
      expect(Object.values(figure).filter(isJsonObject).flatMap(Object.values).filter((piece) => worn.includes(piece)), idOf(recruit)).toEqual([]);
    }
  });

  it("shows foes, whose figures are put together ready, with the very weapons they fight with in their hands", async () => {
    const workspace = await workspaceOnRealFiles();
    const heldFor = new Map(workspace.records("equipment").map((item) => [idOf(item), item["held"]]));
    const dressed = LOOTING_HELL.foes.filter(({ figure }) => workspace.record("figures", figure ?? "") !== undefined);
    // A creature sculpted whole has no record, and holds what its model says.
    expect(dressed.length).toBeGreaterThan(0);
    for (const foe of dressed) {
      const hands = Object.values(objectAt(workspace.record("figures", foe.figure ?? "") ?? {}, "hands")).filter((held) => held !== null);
      expect(new Set(hands), foe.name).toEqual(new Set(foe.equipment.map((id) => heldFor.get(id)).filter((held) => held !== undefined)));
    }
  });

  it("gives a new fighter type a figure of its own to dress, under an id that no other figure of any warband or foe has", async () => {
    const workspace = await workspaceOnRealFiles();
    const recruits = workspace.collection("warbands")!.schema.fields.find((field) => field.key === "recruits");
    if (recruits?.kind !== "list") throw new Error("Warbands lost their fighter types");
    const ids = figuresIn(workspace.snapshot()).map(({ figure }) => idOf(figure));
    expect(new Set(ids).size).toBe(ids.length);
    for (const taken of ["Drummer", "Imp"]) {
      const figure = objectAt(recruits.item.blank([], taken, workspace.snapshot()), "figure");
      expect(ids).not.toContain(idOf(figure));
      expect(objectAt(figure, "body")["build"]).toBe("woman");
    }
  });

  it("starts a new fighter type on any of the models there are, saved as it is, called after the model until it gets a name", async () => {
    const workspace = await workspaceOnRealFiles();
    const recruits = workspace.collection("warbands")!.schema.fields.find((field) => field.key === "recruits");
    if (recruits?.kind !== "list" || !recruits.starts) throw new Error("Fighter types start as nothing");
    const { starts } = recruits;
    const mob = () => workspace.record("warbands", "mad-megs-mob")!;
    const types = () => asArray(mob()["recruits"]).filter(isJsonObject);
    const offered = starts.from(mob(), workspace.snapshot());
    expect(offered.map(({ id }) => id)).toEqual(expect.arrayContaining(["woman", "man", "skeleton", "flayer", "hellhound"]));
    const [woman] = offered;
    for (const start of [...offered, woman!]) {
      const added = starts.item(start, types(), mob(), workspace.snapshot());
      expect(objectAt(objectAt(added, "figure"), "body")["build"]).toBe(start.id);
      workspace.edit("warbands", "mad-megs-mob", ["recruits"], [...types(), added]);
    }
    expect(workspace.problems()).toEqual([]);
    expect(types().slice(-offered.length - 1).map((type) => type["name"])).toEqual([...offered.map(({ label }) => label), `${woman!.label} 2`]);
  });

  it("copies a fighter type with all it has, its looks too, under ids of its own, so the copy is saved as it is and neither changes the other", async () => {
    const workspace = await workspaceOnRealFiles();
    const recruits = workspace.collection("warbands")!.schema.fields.find((field) => field.key === "recruits");
    if (recruits?.kind !== "list" || !recruits.copy) throw new Error("Fighter types can't be copied");
    const types = () => asArray(workspace.record("warbands", "mad-megs-mob")!["recruits"]).filter(isJsonObject);
    const originals = types();
    for (const original of originals) {
      // Whatever a fighter type comes to hold one day is copied as well.
      const copy = recruits.copy({ ...original, someday: ["a", "b"] }, "Poacher", types(), workspace.snapshot());
      const figure = objectAt(original, "figure");
      expect(copy).toEqual({ ...original, someday: ["a", "b"], id: copy["id"], name: "Poacher", figure: { ...figure, id: objectAt(copy, "figure")["id"] } });
      const { someday: _, ...plain } = copy;
      workspace.edit("warbands", "mad-megs-mob", ["recruits"], [...types(), plain]);
    }
    expect(new Set(types().map(idOf)).size).toBe(originals.length * 2);
    const figures = figuresIn(workspace.snapshot()).map(({ figure }) => idOf(figure));
    expect(new Set(figures).size).toBe(figures.length);
    expect(workspace.problems()).toEqual([]);
    expect(types().slice(0, originals.length)).toEqual(originals);
  });

  it("starts a starting fighter as one of its warband's types, under a name of the warband's that nobody has yet", async () => {
    const workspace = await workspaceOnRealFiles();
    const roster = workspace.collection("warbands")!.schema.fields.find((field) => field.key === "startingRoster");
    if (roster?.kind !== "list" || !roster.starts) throw new Error("Starting fighters start as nothing");
    const band: JsonObject = { recruits: [{ id: "hag", name: "Hag" }], namePool: ["Griet", "Lijsbet"], startingRoster: [] };
    const [hag] = roster.starts.from(band, workspace.snapshot());
    expect(hag).toEqual({ id: "hag", label: "Hag" });
    const started = [{ name: "Griet" }, { name: "Lijsbet" }].map((_one, taken, all) => roster.starts!.item(hag!, all.slice(0, taken), band, workspace.snapshot()));
    expect(started).toEqual([{ recruitId: "hag", name: "Griet" }, { recruitId: "hag", name: "Lijsbet" }]);
    expect(roster.starts.item(hag!, started, band, workspace.snapshot())).toEqual({ recruitId: "hag", name: "Hag" });
  });

  it("gives a warband its art: concept art first and big, how it was drawn folded with it, and concept art drafted only from a prompt", async () => {
    const workspace = await workspaceOnRealFiles();
    const warbands = workspace.collection("warbands")!;
    const [first] = warbands.schema.fields;
    expect(first).toMatchObject({ key: "conceptArt", cover: true });
    expect(warbands.schema.fields.filter((field) => field.beside === "cover").map((field) => field.key)).toEqual(["palette", "prompt", "seed", "styleWords"]);
    expect(warbands.schema.fields.find((field) => field.kind === "colors")).toMatchObject({ fromPicture: { key: "conceptArt" } });
    expect(warbands.drafts?.field).toBe("conceptArt");
    expect(warbands.drafts?.draftFrom({ prompt: " " })).toHaveProperty("cannot");
    expect(warbands.drafts?.draftFrom({ prompt: " a mob " })).toEqual({ from: { prompt: "a mob" } });
    expect(warbands.schema.blank([], "Friars")).toMatchObject({ conceptArt: null, palette: [], styleWords: [] });
    expect(workspace.content.collections.map((collection) => collection.id)).not.toContain("art-themes");
  });

  it("never shows an id, which only the files use", () => {
    const schemas = content.collections.flatMap((collection) => [collection.schema, ...collection.schema.fields.flatMap((field) => (field.kind === "list" ? [field.item] : []))]);
    expect(schemas.flatMap((schema) => schema.fields.filter((field) => field.key === "id" && !field.hidden))).toEqual([]);
  });

  it("gives everything not put away a place in its menu, once, in the three groups there are", async () => {
    const workspace = await workspaceOnRealFiles();
    const grids = content.grids ?? [];
    const branches = menuTree({ content, records: workspace.snapshot(), grids, isUnsaved: () => false });
    expect(branches.map((node) => node.label)).toEqual(["Warbands", "Items", "Assets"]);
    const leaves = (nodes: readonly MenuNode[]): MenuLeaf[] => nodes.flatMap((node) => (node.kind === "leaf" ? [node] : leaves(node.nodes)));
    const places = leaves(branches).map((leaf) => placeToHash(leaf.place));
    expect(new Set(places).size).toBe(places.length);
    const records = content.collections.flatMap((collection) => workspace.records(collection.id).filter((record) => !isPutAway(collection, record)));
    expect(places).toHaveLength(records.length + content.comparisons.length + grids.filter((grid) => !grid.putAway).length);
  });

  it("keeps the first fighters' content, for a fighter type without a dressed figure, but shows none of it", async () => {
    const workspace = await workspaceOnRealFiles();
    const away = (id: string) => workspace.records(id).filter((record) => isPutAway(workspace.collection(id), record)).map(idOf);
    for (const id of ["bodies", "families", "garments"]) expect(away(id)).toEqual(workspace.records(id).map(idOf));
    expect(away("parts")).toEqual(expect.arrayContaining(["sword", "coif", "drum"]));
    expect(away("parts")).not.toContain("cleaver");
    const recruits = workspace.collection("warbands")!.schema.fields.find((field) => field.key === "recruits");
    const fields = recruits?.kind === "list" ? recruits.item.fields : [];
    for (const key of ["look", ...fighters.fighterFields.map((field) => field.key)]) expect(fields.find((field) => field.key === key)?.hidden, key).toBe(true);
  });

  it("shows a warband's things to make on tabs, each named for what the page has", () => {
    const { tabs = [], schema } = content.collections.find((collection) => collection.id === "warbands")!;
    expect(tabs.flatMap((tab) => tab.fields ?? []).filter((key) => !schema.fields.some((field) => field.key === key))).toEqual([]);
    const grids = (content.grids ?? []).filter((grid) => !grid.putAway && grid.rowsOnRecords?.collection === "warbands").map((grid) => grid.id);
    expect(tabs.flatMap((tab) => tab.grids ?? []).toSorted()).toEqual(grids.toSorted());
  });

  it("lets new equipment and abilities be added, a weapon once it says what it looks like, but not warbands, which need a line in the theme", async () => {
    const workspace = await workspaceOnRealFiles();
    expect(workspace.add("equipment", "Pike")).toEqual({ id: "pike", name: "Pike" });
    expect(workspace.add("abilities", "Riot")).toMatchObject({ id: "riot-2", name: "Riot" });
    expect(() => workspace.add("warbands", "Friars")).toThrow();
    const warbands = content.collections.find((collection) => collection.id === "warbands")!;
    expect(warbands.schema.blank([], "Friars")).toMatchObject({ id: "friars", name: "Friars" });
    expect(workspace.problems()).toEqual([]);
    workspace.edit("equipment", "pike", ["weapon"], { points: 4, damage: 12, mostDamage: 21, range: 2, noise: 20 });
    expect(workspace.problems()).toHaveLength(1);
    workspace.edit("equipment", "pike", ["held"], "halberd");
    expect(workspace.problems()).toEqual([]);
  });

  it("has new loot ready to be found, and lets a house hold only what can be carried out of it", async () => {
    const workspace = await workspaceOnRealFiles();
    expect(workspace.add("loot", "Altar cloth")).toMatchObject({ id: "altar-cloth", kind: "item", carried: { bulk: "pocket", name: "the altar cloth" } });
    expect(workspace.problems()).toEqual([]);
    const { fields } = workspace.collection("props")!.schema;
    const household = fields.find(({ key }) => key === "household")!;
    const isOffered = (id: string) => isShown(household, { holder: workspace.record("props", id) ?? undefined, fields });
    expect([isOffered("farmhouse"), isOffered("painting")]).toEqual([true, false]);
    workspace.edit("props", "farmhouse", ["household", "goods", 0, "loot"], "toe-of-st-servatius");
    expect(workspace.problems()).toHaveLength(1);
  });

  it("shows a fighter type as a card: stats as tiles, its weapons as cards and other gear as chips, how it looks folded under them", () => {
    const warbands = content.collections.find((collection) => collection.id === "warbands")!;
    const recruits = warbands.schema.fields.find((field) => field.key === "recruits");
    if (recruits?.kind !== "list") throw new Error("Warbands lost their fighter types");
    const fields = recruits.item.fields;
    const stats = fields.find((field) => field.key === "stats");
    expect(stats).toMatchObject({ kind: "group", tiles: true });
    expect(stats?.kind === "group" && stats.fields.map((field) => field.key)).toEqual(ruleset.stats.map((stat) => stat.id));
    const carried = fields.find((field) => field.key === "equipment");
    expect(carried?.kind === "refs" && carried.parts?.map((part) => [part.only.has, part.cards])).toEqual([[true, "weapon"], [false, undefined]]);
    const figure = fields.find((field) => field.key === "figure");
    expect(figure).toMatchObject({ kind: "group", folded: true, apart: true });
    expect(figure?.kind === "group" && figure.fields.filter((field) => !field.hidden).map((field) => field.key)).toEqual(["body", "head", "clothes", "hands"]);
  });

  it("gives an item a weapon's numbers only when ticked, from the ruleset, and an ability's chip how often it can be used", async () => {
    const workspace = await workspaceOnRealFiles();
    const weapon = workspace.collection("equipment")!.schema.fields.find((field) => field.key === "weapon");
    expect(weapon).toMatchObject({ kind: "group", optional: true, tiles: true });
    expect(weapon?.kind === "group" && weapon.fields.map((field) => field.key)).toEqual(ruleset.weaponStats.map((stat) => stat.id));
    const { fields } = workspace.collection("equipment")!.schema;
    const sound = fields.find((field) => field.key === "sound")!;
    const heard = (id: string) => isShown(sound, { holder: workspace.record("equipment", id) ?? undefined, fields });
    expect([heard("cleaver"), heard("breastplate")], "only a weapon sounds like one").toEqual([true, false]);
    const looks = (id: string) => fields.filter((field) => field.label === "Looks like" && isShown(field, { holder: workspace.record("equipment", id) ?? undefined, fields })).map((field) => field.key);
    expect([looks("cleaver"), looks("breastplate")], "a weapon is held, gear is worn").toEqual([["held"], ["worn"]]);
    const recruits = workspace.collection("warbands")!.schema.fields.find((field) => field.key === "recruits");
    const abilities = recruits?.kind === "list" ? recruits.item.fields.find((field) => field.key === "abilities") : undefined;
    const note = abilities?.kind === "refs" ? abilities.note : undefined;
    expect(note?.({ id: "riot", cost: { kind: "cooldown", turns: 4 } })).toContain("4");
    expect(note?.({ id: "drill", cost: { kind: "none" } })).toBeUndefined();
    expect(note?.({ id: "old" })).toBeUndefined();
  });

  it("suggests a fighter type's price from the ruleset: more for better numbers, weapons and abilities, and prices a new type once", async () => {
    const workspace = await workspaceOnRealFiles();
    const recruits = workspace.collection("warbands")!.schema.fields.find((field) => field.key === "recruits");
    if (recruits?.kind !== "list") throw new Error("Warbands lost their fighter types");
    const cost = recruits.item.fields.find((field) => field.key === "cost");
    const suggest = cost?.kind === "number" ? cost.suggest : undefined;
    if (!suggest) throw new Error("A fighter type's cost has no suggestion");
    const price = (fighterType: JsonObject) => suggest(fighterType, workspace.snapshot());
    const rioter: JsonObject = { stats: { points: 6, move: 2, fight: 4, shoot: 4, strength: 4, toughness: 4, wounds: 30 }, equipment: ["bread-knife"], abilities: [] };
    expect(price({ ...rioter, stats: { ...rioter["stats"] as JsonObject, toughness: 6, wounds: 40 } })).toBeGreaterThan(price(rioter));
    expect(price({ ...rioter, equipment: ["sword"] })).toBeGreaterThan(price(rioter));
    expect(price({ ...rioter, abilities: ["light-fingers", "riot"].map((id) => ({ id })) })).toBeGreaterThan(price(rioter));
    expect(price({ ...rioter, equipment: ["bread-knife", "no-such-thing"], abilities: [{ id: "no-such-thing" }] })).toBe(price(rioter));
    const added = recruits.item.blank([], "Recruit");
    expect(added["cost"]).toBe(price(added));
    expect(added["cost"]).toBeGreaterThan(0);
  });

  it("gives a new ability no cost, which the game's check accepts", async () => {
    const workspace = await workspaceOnRealFiles();
    const added = workspace.add("abilities", "Kick");
    expect(added).toMatchObject({ cost: { kind: "none" } });
    expect(workspace.problems()).toEqual([]);
  });
});
