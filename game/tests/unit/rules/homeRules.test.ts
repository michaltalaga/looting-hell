import { describe, expect, it } from "vitest";
import type { HomeDefinition } from "../../../src/domain/model/home";
import { DataDrivenHomeRules } from "../../../src/rules/home/dataDrivenHomeRules";
import { HELLMOUTH_CAMP } from "../../../src/themes/lootingHell/home";
import { DIVINE } from "../../../src/themes/divine/divineTheme";

const camp = new DataDrivenHomeRules(HELLMOUTH_CAMP);
const empty = { levels: {} };

describe("data-driven home rules", () => {
  it("offers the first level of an unbuilt improvement", () => {
    const check = camp.check(empty, "gaping-jaw");
    expect(check.refusals).toEqual([]);
    expect(check.nextLevel?.cost).toBe(40);
  });

  it("raises and lowers levels, forgetting an improvement at level 0", () => {
    const built = camp.raise(camp.raise(empty, "gaping-jaw"), "gaping-jaw");
    expect(camp.level(built, "gaping-jaw")).toBe(2);
    expect(camp.lower(camp.lower(built, "gaping-jaw"), "gaping-jaw")).toEqual(empty);
    expect(camp.lower(empty, "gaping-jaw")).toEqual(empty);
  });

  it("refuses past the highest level", () => {
    const full = { levels: { "bell-of-alarms": 2 } };
    expect(camp.check(full, "bell-of-alarms")).toEqual({ nextLevel: null, refusals: [{ code: "maxLevel" }] });
  });

  it("refuses an unknown improvement", () => {
    expect(camp.check(empty, "moat").refusals).toEqual([{ code: "unknownImprovement", improvementId: "moat" }]);
    expect(camp.definition("moat")).toBeUndefined();
  });

  it("enforces prerequisites", () => {
    expect(camp.check({ levels: { "cauldron-forge": 1 } }, "reliquary").refusals).toEqual([
      { code: "prerequisite", improvementId: "cauldron-forge", level: 2 },
    ]);
    expect(camp.check({ levels: { "cauldron-forge": 2 } }, "reliquary").refusals).toEqual([]);
    expect(() => camp.raise(empty, "reliquary")).toThrow(/prerequisite/);
  });

  it("enforces exclusive groups", () => {
    const divine = new DataDrivenHomeRules(DIVINE.home);
    const sworn = divine.raise(empty, "patron-of-war");
    expect(divine.check(sworn, "patron-of-thieves").refusals).toEqual([
      { code: "exclusive", groupId: "patron", takenBy: "patron-of-war" },
    ]);
  });

  it("enforces a capacity budget", () => {
    const ship: HomeDefinition = {
      capacity: { name: "power", budget: 3 },
      improvements: [
        {
          id: "engine",
          name: "Engine",
          kindName: "Module",
          capacityCost: 2,
          levels: [
            { cost: 1, upkeep: 0, effects: [], summary: "" },
            { cost: 1, upkeep: 0, effects: [], summary: "" },
          ],
        },
        {
          id: "gun",
          name: "Gun",
          kindName: "Module",
          capacityCost: 1,
          levels: [{ cost: 1, upkeep: 0, effects: [], summary: "" }],
        },
        { id: "bunk", name: "Bunk", kindName: "Module", levels: [{ cost: 1, upkeep: 0, effects: [], summary: "" }] },
      ],
    };
    const rules = new DataDrivenHomeRules(ship);
    const engine = rules.raise(empty, "engine");
    expect(rules.capacity(engine)).toEqual({ used: 2, budget: 3 });
    expect(rules.check(engine, "engine").refusals).toEqual([{ code: "capacity", needed: 2, free: 1 }]);
    expect(rules.check(engine, "gun").refusals).toEqual([]);
    expect(rules.check(engine, "bunk").refusals).toEqual([]);
    expect(camp.capacity(engine)).toBeNull();
  });

  it("adds up upkeep and lists the effects of current levels only", () => {
    const home = { levels: { "gaping-jaw": 3, "bell-of-alarms": 1 } };
    expect(camp.upkeep(home)).toBe(6 + 6);
    expect(camp.improvementUpkeep(home, "cauldron-forge")).toBe(0);
    expect(camp.activeEffects(home)).toEqual([
      { effect: { kind: "recruitDiscount", params: { recruitId: "rioter", amount: 5 } }, improvementId: "gaping-jaw" },
      { effect: { kind: "fighterCapacity", params: { amount: 1 } }, improvementId: "gaping-jaw" },
      { effect: { kind: "grantAbility", params: { abilityId: "tocsin" } }, improvementId: "bell-of-alarms" },
    ]);
  });

  it("makes an improvement dormant when it loses a prerequisite: no effects, no upkeep", () => {
    const home = { levels: { "cauldron-forge": 1, reliquary: 1 } };
    expect(camp.isDormant(home, "reliquary")).toBe(true);
    expect(camp.isDormant(home, "cauldron-forge")).toBe(false);
    expect(camp.isDormant(empty, "reliquary")).toBe(false);
    expect(camp.isDormant(home, "moat")).toBe(false);
    expect(camp.improvementUpkeep(home, "reliquary")).toBe(0);
    expect(camp.activeEffects(home).map((e) => e.improvementId)).toEqual(["cauldron-forge"]);
  });
});
