import { describe, expect, it } from "vitest";
import type { HomeDefinition } from "../../../src/domain/model/home";
import { homeForWarband } from "../../../src/domain/model/home";
import { DataDrivenHomeRules } from "../../../src/rules/home/dataDrivenHomeRules";
import { HELLMOUTH_CAMP } from "../../../src/themes/lootingHell/home";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { needing } from "../support/fixtures";

const camp = new DataDrivenHomeRules(HELLMOUTH_CAMP);
/** The camp, but that its Reliquary needs the forge. */
const strict = new DataDrivenHomeRules(needing("reliquary", { improvementId: "cauldron-forge", level: 2 }).home);
const empty = { levels: {} };

describe("data-driven home rules", () => {
  it("offers the first level of an unbuilt improvement", () => {
    const check = camp.check(empty, "gaping-jaw");
    expect(check.refusals).toEqual([]);
    expect(check.nextLevel?.cost).toBe(160);
  });

  it("raises and lowers levels, forgetting an improvement at level 0", () => {
    const built = camp.raise(camp.raise(empty, "gaping-jaw"), "gaping-jaw");
    expect(camp.level(built, "gaping-jaw")).toBe(2);
    expect(camp.lower(camp.lower(built, "gaping-jaw"), "gaping-jaw")).toEqual(empty);
    expect(camp.lower(empty, "gaping-jaw")).toEqual(empty);
  });

  it("sells what is left of an improvement for a share of what all its levels cost, one still being built too", () => {
    const built = { levels: { "gaping-jaw": 2 }, building: { "gaping-jaw": 1 } };
    const rules = new DataDrivenHomeRules({ ...HELLMOUTH_CAMP, salvagePercent: 33 });
    expect(rules.cost(built, "gaping-jaw")).toBe(160 + 200);
    expect(rules.salvage(built, "gaping-jaw")).toBe(118);
    expect(rules.salvage(empty, "gaping-jaw")).toBe(0);
    expect(rules.cost(built, "moat")).toBe(0);
    expect(new DataDrivenHomeRules(DIVINE.home).salvage({ levels: { "patron-of-war": 1 } }, "patron-of-war"), "a theme that names no share").toBe(0);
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
    expect(strict.check({ levels: { "cauldron-forge": 1 } }, "reliquary").refusals).toEqual([
      { code: "prerequisite", improvementId: "cauldron-forge", level: 2 },
    ]);
    expect(strict.check({ levels: { "cauldron-forge": 2 } }, "reliquary").refusals).toEqual([]);
    expect(() => strict.raise(empty, "reliquary")).toThrow(/prerequisite/);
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
    expect(camp.upkeep(home)).toBe(24 + 16);
    expect(camp.improvementUpkeep(home, "cauldron-forge")).toBe(0);
    expect(camp.activeEffects(home)).toEqual([
      { effect: { kind: "missionIntel", params: { level: 1 } }, improvementId: "bell-of-alarms" },
      { effect: { kind: "fighterCapacity", params: { amount: 4 } }, improvementId: "gaping-jaw" },
      { effect: { kind: "recruitDiscount", params: { recruitId: "rioter", amount: 15 } }, improvementId: "gaping-jaw" },
      { effect: { kind: "recruitDiscount", params: { recruitId: "looter", amount: 15 } }, improvementId: "gaping-jaw" },
    ]);
  });

  it("makes an improvement dormant when it loses a prerequisite: no effects, no upkeep", () => {
    const home = { levels: { "cauldron-forge": 1, reliquary: 1 } };
    expect(strict.isDormant(home, "reliquary")).toBe(true);
    expect(strict.isDormant(home, "cauldron-forge")).toBe(false);
    expect(strict.isDormant(empty, "reliquary")).toBe(false);
    expect(strict.isDormant(home, "moat")).toBe(false);
    expect(strict.improvementUpkeep(home, "reliquary")).toBe(0);
    expect(strict.activeEffects(home).map((e) => e.improvementId)).toEqual(["cauldron-forge"]);
  });

  it("builds a level that takes missions: the level below works, nothing more is raised, and each mission brings it nearer", () => {
    const slow = new DataDrivenHomeRules({
      improvements: [
        {
          id: "tower",
          name: "Tower",
          kindName: "Watchtower",
          levels: [
            { cost: 1, upkeep: 1, effects: [{ kind: "missionIntel", params: { level: 1 } }], summary: "" },
            { cost: 1, upkeep: 5, buildMissions: 2, effects: [{ kind: "missionIntel", params: { level: 2 } }], summary: "" },
          ],
        },
        { id: "keep", name: "Keep", kindName: "Keep", prerequisites: [{ improvementId: "tower", level: 2 }], levels: [{ cost: 1, upkeep: 0, effects: [], summary: "" }] },
      ],
    });
    const raised = slow.raise(slow.raise(empty, "tower"), "tower");
    expect(slow.level(raised, "tower")).toBe(2);
    expect(slow.missionsToBuild(raised, "tower")).toBe(2);
    expect(slow.upkeep(raised)).toBe(1);
    expect(slow.activeEffects(raised).map((sourced) => sourced.effect.params)).toEqual([{ level: 1 }]);
    expect(slow.check(raised, "keep").refusals).toEqual([{ code: "prerequisite", improvementId: "tower", level: 2 }]);
    const once = slow.afterMission(raised);
    expect(slow.missionsToBuild(once, "tower")).toBe(1);
    const done = slow.afterMission(once);
    expect(done).toEqual({ levels: { tower: 2 } });
    expect(slow.upkeep(done)).toBe(5);
    expect(slow.check(done, "keep").refusals).toEqual([]);
    expect(slow.afterMission(done)).toEqual(done);
    expect(slow.lower(raised, "tower")).toEqual({ levels: { tower: 1 } });
  });

  it("refuses to raise a level still being built", () => {
    const building = { levels: { "gaping-jaw": 1 }, building: { "gaping-jaw": 3 } };
    expect(camp.check(building, "gaping-jaw").refusals).toEqual([{ code: "underConstruction", improvementId: "gaping-jaw", missionsLeft: 3 }]);
  });
});

describe("each warband's home", () => {
  it("holds the shared buildings and the warband's own, and none of another's", () => {
    const ids = (warbandTypeId: string) => homeForWarband(HELLMOUTH_CAMP, warbandTypeId).improvements.map((improvement) => improvement.id);
    expect(ids("mad-megs-mob")).toEqual(expect.arrayContaining(["bonesetters-tent", "bell-of-alarms", "gaping-jaw", "reliquary"]));
    expect(ids("mad-megs-mob")).not.toContain("sutlers-wagon");
    expect(ids("landsknechts")).toEqual(expect.arrayContaining(["bonesetters-tent", "bell-of-alarms", "sutlers-wagon", "drill-yard"]));
    expect(ids("landsknechts")).not.toContain("gaping-jaw");
  });
});
