import { describe, expect, it } from "vitest";
import type { MusterDraft } from "../../../src/domain/rules/effects";
import { EffectRegistry } from "../../../src/rules/effects/effectRegistry";
import type { RegisteredEffectHandler } from "../../../src/rules/effects/effectRegistry";
import { STANDARD_EFFECT_HANDLERS } from "../../../src/rules/effects/handlers";
import { numberParam, optionalStringParam, paramProblems, stringParam } from "../../../src/rules/effects/params";
import { STANDARD_STATS } from "../../../src/rules/standard/stats";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";

const registry = new EffectRegistry(STANDARD_EFFECT_HANDLERS);
const recruit = (id: string) => {
  const found = MAD_MEGS_MOB.recruits.find((r) => r.id === id);
  if (!found) throw new Error(id);
  return found;
};
const effect = (kind: string, params: Record<string, string | number>, improvementId = "imp") => ({
  effect: { kind, params },
  improvementId,
});
const gold = { id: "gold", name: "Gold", kind: "currency" as const };
const relic = { id: "relic", name: "Relic", kind: "item" as const };

function draft(): MusterDraft {
  const fighter = (id: string, recruitId: string, equipment: string[]) => ({
    id,
    name: id,
    recruitId,
    stats: { move: 4, fight: 3, shoot: 2, toughness: 3, wounds: 1 },
    equipment: equipment.map((equipmentId) => ({ equipmentId, fromImprovementId: null })),
    statChanges: [],
  });
  return {
    fighters: [fighter("a", "brute", ["cleaver"]), fighter("b", "rioter", []), fighter("c", "brute", [])],
    abilities: [],
  };
}

describe("effect registry", () => {
  it("refuses two handlers for one kind", () => {
    const handler = STANDARD_EFFECT_HANDLERS[0] as RegisteredEffectHandler;
    expect(() => new EffectRegistry([handler, handler])).toThrow(/Two effect handlers/);
  });

  it("reports unknown kinds and bad parameters", () => {
    expect(registry.problemsWith({ kind: "moat", params: {} })).toEqual(['no handler for effect "moat"']);
    expect(registry.problemsWith({ kind: "recruitDiscount", params: { amount: "5" } })).toEqual([
      'recruitDiscount: "amount" should be a number',
    ]);
    expect(registry.problemsWith({ kind: "healDiscount", params: {} })).toEqual(['healDiscount: missing "percent"']);
    expect(registry.problemsWith({ kind: "recruitDiscount", params: { amount: 5 } })).toEqual([]);
  });

  it("knows each kind's category and fails loudly on unknown ones", () => {
    expect(registry.categoryOf("grantAbility")).toBe("ability");
    expect(registry.categoryOf("statBonus")).toBe("roster");
    expect(registry.categoryOf("lootBonus")).toBe("home");
    expect(() => registry.categoryOf("moat")).toThrow(/No effect handler/);
  });

  it("leaves every value alone when nothing is active", () => {
    const hooks = registry.hooksFor([]);
    expect(hooks.recruitCost(30, recruit("rioter"))).toBe(30);
    expect(hooks.healCost(24)).toBe(24);
    expect(hooks.recovery(1)).toBe(1);
    expect(hooks.intel(0)).toBe(0);
    expect(hooks.lootValue(10, gold)).toBe(10);
    expect(hooks.capacity(10)).toBe(10);
    expect(hooks.muster(draft(), { stats: STANDARD_STATS })).toEqual(draft());
  });
});

describe("effect handlers", () => {
  it("recruitDiscount lowers the cost of one recruit, never below zero", () => {
    const hooks = registry.hooksFor([effect("recruitDiscount", { amount: 5, recruitId: "rioter" })]);
    expect(hooks.recruitCost(30, recruit("rioter"))).toBe(25);
    expect(hooks.recruitCost(35, recruit("looter"))).toBe(35);
    expect(registry.hooksFor([effect("recruitDiscount", { amount: 50 })]).recruitCost(35, recruit("looter"))).toBe(0);
  });

  it("fasterRecovery mends the wounded by more missions each mission", () => {
    expect(registry.hooksFor([effect("fasterRecovery", { missions: 1 })]).recovery(1)).toBe(2);
    expect(registry.hooksFor([effect("fasterRecovery", { missions: 1 }), effect("fasterRecovery", { missions: 2 })]).recovery(1)).toBe(4);
  });

  it("missionIntel raises what is known of guards to its level, never lowering it", () => {
    expect(registry.hooksFor([effect("missionIntel", { level: 1 })]).intel(0)).toBe(1);
    expect(registry.hooksFor([effect("missionIntel", { level: 1 })]).intel(2)).toBe(2);
  });

  it("healDiscount takes a percentage off", () => {
    expect(registry.hooksFor([effect("healDiscount", { percent: 50 })]).healCost(24)).toBe(12);
    expect(registry.hooksFor([effect("healDiscount", { percent: 100 })]).healCost(24)).toBe(0);
  });

  it("lootBonus raises what loot sells for, coin and things alike", () => {
    const hooks = registry.hooksFor([effect("lootBonus", { percent: 20 })]);
    expect(hooks.lootValue(50, gold)).toBe(60);
    expect(hooks.lootValue(250, relic)).toBe(300);
  });

  it("fighterCapacity makes room for more fighters, adding up across buildings", () => {
    expect(registry.hooksFor([effect("fighterCapacity", { amount: 2 })]).capacity(10)).toBe(12);
    expect(registry.hooksFor([effect("fighterCapacity", { amount: 2 }), effect("fighterCapacity", { amount: 3 })]).capacity(7)).toBe(12);
  });

  it("equipmentGrant gives items in roster order, skipping fighters who have one", () => {
    const result = registry
      .hooksFor([effect("equipmentGrant", { equipmentId: "cleaver", count: 1 }, "forge")])
      .muster(draft(), { stats: STANDARD_STATS });
    expect(result.fighters.map((f) => f.equipment.map((e) => `${e.equipmentId}:${e.fromImprovementId}`))).toEqual([
      ["cleaver:null"],
      ["cleaver:forge"],
      [],
    ]);
  });

  it("statBonus raises a stat for one kind of recruit and records where it came from", () => {
    const result = registry
      .hooksFor([effect("statBonus", { statId: "toughness", amount: 1, recruitId: "brute" }, "forge")])
      .muster(draft(), { stats: STANDARD_STATS });
    expect(result.fighters.map((f) => f.stats["toughness"])).toEqual([4, 3, 4]);
    expect(result.fighters[0]?.statChanges).toEqual([{ statId: "toughness", amount: 1, improvementId: "forge" }]);
  });

  it("statBonus without a recruit applies to everyone, and refuses an unknown stat", () => {
    const everyone = registry
      .hooksFor([effect("statBonus", { statId: "move", amount: 1 })])
      .muster(draft(), { stats: STANDARD_STATS });
    expect(everyone.fighters.every((f) => f.stats["move"] === 5)).toBe(true);
    expect(() =>
      registry
        .hooksFor([effect("statBonus", { statId: "luck", amount: 1 })])
        .muster(draft(), { stats: STANDARD_STATS })
    ).toThrow(/Unknown stat/);
  });

  it("grantAbility adds a warband-wide reference, passing other parameters to the ability", () => {
    const result = registry
      .hooksFor([effect("grantAbility", { abilityId: "burning-relic", uses: 2 }, "reliquary")])
      .muster(draft(), { stats: STANDARD_STATS });
    expect(result.abilities).toEqual([
      {
        reference: { id: "burning-relic", params: { uses: 2 }, scope: { kind: "warband" } },
        source: { kind: "home", improvementId: "reliquary" },
      },
    ]);
  });

  it("folds several effects in order", () => {
    const hooks = registry.hooksFor([
      effect("recruitDiscount", { amount: 5 }),
      effect("recruitDiscount", { amount: 3, recruitId: "rioter" }),
    ]);
    expect(hooks.recruitCost(30, recruit("rioter"))).toBe(22);
  });
});

describe("effect parameters", () => {
  it("checks a spec, with optional parameters", () => {
    expect(paramProblems({ a: 1 }, { a: "number", b: "string?" })).toEqual([]);
    expect(paramProblems({ b: 2 }, { a: "number", b: "string?" })).toEqual(['missing "a"', '"b" should be a string']);
  });

  it("reads typed parameters and refuses the wrong type", () => {
    expect(numberParam({ a: 1 }, "a")).toBe(1);
    expect(stringParam({ a: "x" }, "a")).toBe("x");
    expect(optionalStringParam({}, "a")).toBeUndefined();
    expect(() => numberParam({ a: "1" }, "a")).toThrow();
    expect(() => stringParam({ a: 1 }, "a")).toThrow();
  });
});
