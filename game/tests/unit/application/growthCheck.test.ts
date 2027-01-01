import { describe, expect, it } from "vitest";
import { growthProblems } from "../../../src/application/growthCheck";
import type { GrowthPlan, NeededThing } from "../../../src/domain/model/growth";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const PLAN = LOOTING_HELL.home.growth!;
const problemsOf = (change: Partial<GrowthPlan>) => growthProblems({ ...LOOTING_HELL, home: { ...LOOTING_HELL.home, growth: { ...PLAN, ...change } } });
const [needy, other] = PLAN.newcomers.filter(({ needs }) => needs);
const needing = (change: Partial<NeededThing>) => problemsOf({ newcomers: [{ ...needy!, needs: { ...needy!.needs!, ...change } }] });

describe("how a theme's camp grows", () => {
  it("is right as the game has it, in a theme without it, and with a building that is no more", () => {
    expect(problemsOf({})).toEqual([]);
    const { growth: _, ...home } = LOOTING_HELL.home;
    expect(growthProblems({ ...LOOTING_HELL, home })).toEqual([]);
    expect(problemsOf({ newcomers: [{ ...needy!, improvementId: "torn-down-for-good" }] })).toEqual([]);
  });

  it("is wrong with places that hold no more than the one before, or none for all there is", () => {
    for (const sites of [[], [{ holds: 3 }], [{}, { holds: 3 }], [{ holds: 3 }, { holds: 3 }, {}]]) expect(problemsOf({ sites })).not.toEqual([]);
  });

  it("is wrong with somebody unknown, or who needs what nobody could bring them", () => {
    expect(problemsOf({ newcomers: [{ ...needy!, villager: "nobody" }] })).toHaveLength(1);
    expect(needing({ districtId: "nowhere" })).toHaveLength(1);
    const relic = LOOTING_HELL.loot.find(({ kept, forCamp }) => kept && !forCamp)!;
    for (const lootId of ["nothing", relic.id, "silver-chalice"]) expect(needing({ lootId }), lootId).toHaveLength(1);
  });

  it("is wrong with two things in one place, as one raid there would have to be told of twice", () => {
    expect(problemsOf({ newcomers: [needy!, { ...other!, needs: { ...other!.needs!, districtId: needy!.needs!.districtId } }] })).toHaveLength(1);
  });
});
