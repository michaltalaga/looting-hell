import { describe, expect, it } from "vitest";
import { objectAt } from "../../../admin/editor/json.ts";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { ContentSnapshot } from "../../../admin/editor/schema.ts";
import { isShown, offeredBy } from "../../../admin/editor/schema.ts";
import type { GroupField, RefField } from "../../../admin/editor/schema.ts";
import { FIGHTER_FIGURE, figuresIn } from "../../../admin/lootingHell/wardrobe/figures.ts";
import { EQUIPMENT_CHECK, LOADOUT, equippedFigure, handOf } from "../../../admin/lootingHell/wardrobe/loadout.ts";
import { GEAR_LOOK } from "../../../admin/lootingHell/wardrobe/wornGear.ts";

const BLADE = { range: 1 };
/** Weapons for one hand and for two, gear that is worn, and gear that isn't seen. */
const EQUIPMENT: JsonObject[] = [
  { id: "knife", name: "Knife", weapon: BLADE, held: "knife" },
  { id: "cleaver", name: "Cleaver", weapon: BLADE, held: "cleaver" },
  { id: "sword", name: "Sword", weapon: BLADE, held: "notched-sword" },
  { id: "halberd", name: "Halberd", weapon: BLADE, held: "halberd" },
  { id: "arquebus", name: "Arquebus", weapon: BLADE, held: "arquebus" },
  { id: "breastplate", name: "Breastplate", worn: "breastplate" },
  { id: "helmet", name: "Helmet", worn: "hat-kettle" },
  { id: "drum", name: "Drum" },
];
const PARTS: JsonObject[] = [
  { id: "knife", place: "hand", handling: "stab" },
  { id: "cleaver", place: "hand", handling: "chop" },
  { id: "notched-sword", place: "hand", handling: "swing" },
  { id: "halberd", place: "hand", handling: "pole" },
  { id: "arquebus", place: "hand", handling: "gun" },
  { id: "coif", place: "hat" },
];
const contentWith = (equipment: readonly JsonObject[] = EQUIPMENT): ContentSnapshot => new Map([["equipment", equipment], ["parts", PARTS]]);
const CONTENT = contentWith();

const fighter = (equipment: readonly string[], clothes: JsonObject = {}, build = "woman"): JsonObject => ({
  id: "meg",
  name: "Meg",
  equipment,
  figure: { id: "meg", body: { build }, head: { head: "head-old", hat: "none" }, clothes: { main: "dress", over: "none", ...clothes } },
});
const handsOf = (type: JsonObject, content = CONTENT) => objectAt(equippedFigure(type, content), "hands");
const overOf = (type: JsonObject, content = CONTENT) => objectAt(equippedFigure(type, content), "clothes")["over"];

/** The fighter type once this was chosen on its figure, in one of its groups. */
function choose(type: JsonObject, section: string, key: string, value: string | null, content = CONTENT): JsonObject {
  const group = LOADOUT.read(type, content);
  return LOADOUT.write(type, { ...group, [section]: { ...objectAt(group, section), [key]: value } }, content);
}

describe("what a fighter has in its hands", () => {
  it.each([
    ["nothing", [], { right: null, left: null }],
    ["its one weapon in the right", ["knife"], { right: "knife", left: null }],
    ["its first weapon in the right and the next in the left", ["cleaver", "knife"], { right: "cleaver", left: "knife" }],
    ["two of a kind", ["knife", "knife"], { right: "knife", left: "knife" }],
    ["one weapon that takes both", ["halberd", "knife"], { right: "halberd", left: null }],
    ["beside its first none that takes both, but the next that doesn't", ["knife", "halberd", "cleaver"], { right: "knife", left: "cleaver" }],
    ["no more than two", ["knife", "cleaver", "sword"], { right: "knife", left: "cleaver" }],
    ["only weapons, gear apart", ["drum", "breastplate", "knife"], { right: "knife", left: null }],
    ["what a weapon looks like, whatever it is called", ["sword"], { right: "notched-sword", left: null }],
  ])("is %s", (_what, equipment, hands) => {
    expect(handsOf(fighter(equipment))).toEqual(hands);
  });

  it("is nothing on a creature, which has no hands, though it carries it", () => {
    expect(handsOf(fighter(["knife"], {}, "hellhound"))).toEqual({});
    expect(handOf(0, fighter(["knife"], {}, "hellhound"), CONTENT)).toBeUndefined();
  });

  it("is said beside each weapon, and nothing beside gear", () => {
    const said = (equipment: readonly string[]) => equipment.map((_id, index) => handOf(index, fighter(equipment), CONTENT));
    expect(said(["knife", "drum", "cleaver", "sword"])).toEqual(["right hand", undefined, "left hand", "not in hand"]);
    expect(said(["arquebus", "sword"])).toEqual(["both hands", "not in hand"]);
  });
});

describe("choosing for a hand", () => {
  const armed = (equipment: readonly string[], hand: string, weapon: string | null) => choose(fighter(equipment), "hands", hand, weapon)["equipment"];

  it.each([
    ["gives the first weapon", ["breastplate"], "right", "knife", ["knife", "breastplate"]],
    ["gives the left one its own, after the right one's", ["knife", "breastplate"], "left", "cleaver", ["knife", "cleaver", "breastplate"]],
    ["puts it in place of the one there", ["knife", "cleaver", "drum"], "left", "sword", ["knife", "sword", "drum"]],
    ["may give both hands the same", ["knife"], "left", "knife", ["knife", "knife"]],
    ["takes the one there away", ["knife", "cleaver"], "left", null, ["knife"]],
    ["moves the left one over once the right is emptied", ["knife", "cleaver"], "right", null, ["cleaver"]],
    ["swaps a weapon in hand with one that wasn't", ["arquebus", "sword"], "right", "sword", ["sword", "arquebus"]],
    ["puts away what the left held for one that takes both", ["knife", "cleaver", "breastplate"], "right", "halberd", ["halberd", "breastplate"]],
  ])("%s", (_what, before, hand, weapon, after) => {
    expect(armed(before, hand, weapon)).toEqual(after);
  });

  it("shows on the figure what was chosen, and keeps no hands with the figure itself", () => {
    const type = choose(choose(fighter([]), "hands", "right", "sword"), "hands", "left", "knife");
    expect(handsOf(type)).toEqual({ right: "notched-sword", left: "knife" });
    expect(objectAt(type, "figure")).not.toHaveProperty("hands");
  });

  it("offers the right hand every weapon, and the left one those that leave a hand free, while there is a use for it", () => {
    const hands = FIGHTER_FIGURE.fields.find((field): field is GroupField => field.kind === "group" && field.key === "hands")!;
    const offered = (key: string) => EQUIPMENT.filter((item) => (hands.fields.find((field) => field.key === key) as RefField).offers?.(item, CONTENT)).map((item) => item["id"]);
    expect(offered("right")).toEqual(["knife", "cleaver", "sword", "halberd", "arquebus"]);
    expect(offered("left")).toEqual(["knife", "cleaver", "sword"]);
    const shown = (equipment: readonly string[]) => {
      const holder = objectAt(LOADOUT.read(fighter(equipment), CONTENT), "hands");
      return hands.fields.filter((field) => isShown(field, { holder, fields: hands.fields })).map((field) => field.key);
    };
    expect(shown([])).toEqual(["right"]);
    expect(shown(["knife"])).toEqual(["right", "left"]);
    expect(shown(["halberd", "knife"])).toEqual(["right"]);
  });
});

describe("gear that is seen", () => {
  it("is worn by whoever carries it, over what the figure has there itself, and by nobody else", () => {
    expect(overOf(fighter(["breastplate"], { over: "jerkin" }))).toBe("breastplate");
    expect(overOf(fighter([], { over: "jerkin" }))).toBe("jerkin");
    // Kept from before the breastplate was gear.
    expect(overOf(fighter([], { over: "breastplate" }))).toBe("none");
  });

  it("may be of any slot for gear, such as a helmet, without a word in the code", () => {
    expect(objectAt(equippedFigure(fighter(["helmet"]), CONTENT), "head")["hat"]).toBe("hat-kettle");
    expect(choose(fighter(["knife"]), "head", "hat", "hat-kettle")["equipment"]).toEqual(["knife", "helmet"]);
  });

  it("is carried once it is chosen on the figure, and no more once another piece or nothing is", () => {
    const armoured = choose(fighter(["knife"], { over: "jerkin" }), "clothes", "over", "breastplate");
    expect(armoured["equipment"]).toEqual(["knife", "breastplate"]);
    expect(objectAt(objectAt(armoured, "figure"), "clothes")["over"]).toBe("none");
    const inLeather = choose(armoured, "clothes", "over", "jerkin");
    expect(inLeather["equipment"]).toEqual(["knife"]);
    expect(overOf(inLeather)).toBe("jerkin");
    expect(choose(armoured, "clothes", "over", "none")["equipment"]).toEqual(["knife"]);
  });

  it("isn't worn while it is a weapon", () => {
    const asWeapon = contentWith(EQUIPMENT.map((item) => (item["id"] === "breastplate" ? { ...item, weapon: BLADE, held: "knife" } : item)));
    expect(overOf(fighter(["breastplate"]), asWeapon)).toBe("none");
    expect(handsOf(fighter(["breastplate"]), asWeapon)["right"]).toBe("knife");
  });
});

describe("a fighter's other looks", () => {
  it("change without touching what it carries, or what a slot for gear keeps under it", () => {
    const type = fighter(["knife", "breastplate"], { over: "jerkin" });
    const dyed = choose(type, "clothes", "mainColour", "#ff0000");
    expect(dyed).toEqual({ ...type, figure: { ...objectAt(type, "figure"), clothes: { main: "dress", over: "jerkin", mainColour: "#ff0000" } } });
    // One made before a slot was says nothing of it, and still does.
    const bare: JsonObject = { ...type, figure: { id: "meg", body: { build: "woman" }, clothes: { main: "dress" } } };
    expect(choose(bare, "clothes", "main", "tunic")["figure"]).toEqual({ id: "meg", body: { build: "woman" }, clothes: { main: "tunic" } });
  });

  it("may turn it into a creature and back, with all it carried", () => {
    const hound = choose(fighter(["knife", "breastplate"]), "body", "build", "hellhound");
    expect(hound["equipment"]).toEqual(["knife", "breastplate"]);
    expect(choose(hound, "body", "build", "woman")).toEqual(fighter(["knife", "breastplate"]));
  });

  it("are given with all it carries to whoever shows it: villagers and ready figures hold what their own record says", () => {
    const ready: JsonObject = { id: "imp", name: "Imp", hands: { right: "knife" } };
    const content = new Map([...CONTENT, ["warbands", [{ id: "mob", name: "Mob", recruits: [fighter(["cleaver"])] }]], ["figures", [ready]]]);
    expect(figuresIn(content).map(({ figure }) => objectAt(figure, "hands")["right"])).toEqual(["cleaver", "knife"]);
  });
});

describe("what a weapon or a piece of gear looks like", () => {
  const problems = (item: JsonObject) => EQUIPMENT_CHECK.problems(contentWith([item]));

  it("must be said of a weapon, and be something to hold, or a fighter would be seen without it", () => {
    expect(EQUIPMENT_CHECK.problems(CONTENT)).toEqual([]);
    expect(problems({ id: "pike", name: "Pike", weapon: BLADE })).toHaveLength(1);
    expect(problems({ id: "pike", name: "Pike", weapon: BLADE, held: "coif" })).toHaveLength(1);
    expect(problems({ id: "pike", name: "Pike", weapon: BLADE, held: "gone" })).toHaveLength(1);
  });

  it("may be nothing for gear, or a piece there is", () => {
    expect(problems({ id: "sack", name: "Sack", worn: "none" })).toEqual([]);
    expect(problems({ id: "sack", name: "Sack", worn: "ballgown" })).toHaveLength(1);
  });

  it("is asked of gear only while it isn't a weapon", () => {
    const place = (item: JsonObject) => ({ holder: item, fields: [GEAR_LOOK] });
    expect(isShown(GEAR_LOOK, place({ id: "drum" }))).toBe(true);
    expect(isShown(GEAR_LOOK, place({ id: "knife", weapon: BLADE }))).toBe(false);
    expect(offeredBy(GEAR_LOOK, place({})).map(({ id }) => id)).toEqual(expect.arrayContaining(["none", "breastplate", "hat-kettle"]));
  });
});
