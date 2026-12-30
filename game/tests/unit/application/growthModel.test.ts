import { describe, expect, it } from "vitest";
import { growthModel } from "../../../src/application/presenters/growthModel";
import type { FighterAftermath } from "../../../src/domain/model/aftermath";
import { ADVANCE_THRESHOLDS } from "../../../src/rules/standard/advancement";
import { context, fighterNamed, newCampaign, updateFighter } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const { id } = fighterNamed(camp, "Old Trui");
const [first, second] = ADVANCE_THRESHOLDS as [number, number];

/** What a fighter gained who now has this much experience and has risen so many levels in this battle. */
const grown = (experience: number, gained: number, levels = 0, more: Partial<FighterAftermath> = {}) => {
  const before = ADVANCE_THRESHOLDS.filter((threshold) => experience - gained >= threshold).length;
  const state = updateFighter(camp, id, { experience, advances: before + levels });
  const advances = Array.from({ length: levels }, () => ({ statId: "toughness", amount: 1 }));
  return growthModel({ fighterId: id, name: "Old Trui", takenOutBy: null, injuryId: null, died: false, experienceGained: gained, advances, ...more }, state, ctx);
};

describe("what a fighter learnt in a battle", () => {
  it("fills part of the way to the next level", () => {
    const growth = grown(second - 1, 1);
    expect(growth).toMatchObject({ learnt: "+1", levels: [] });
    expect(growth?.fills).toEqual([{ from: (second - 2 - first) / (second - first), to: (second - 1 - first) / (second - first) }]);
  });

  it("fills the way to every level reached, and goes on from its start to the one after", () => {
    expect(grown(first + 1, first + 1, 1)?.fills).toEqual([{ from: 0, to: 1 }, { from: 0, to: 1 / (second - first) }]);
    const growth = grown(second + 1, second + 1, 2);
    // Nothing is left to go on to after the last one.
    expect(growth?.fills).toEqual([{ from: 0, to: 1 }, { from: 0, to: 1 }, { from: 1, to: 1 }]);
    expect(growth?.levels).toHaveLength(2);
    expect(new Set(growth?.levels.map(({ label }) => label)).size).toBe(2);
    // Just there, the next way is still empty.
    expect(grown(first, 1, 1)?.fills.at(-1)).toEqual({ from: 0, to: 0 });
  });

  it("is a way already full for one who has no level left to reach", () => {
    expect(grown(ADVANCE_THRESHOLDS.at(-1)! + 10, 3)?.fills).toEqual([{ from: 1, to: 1 }]);
    expect(grown(ADVANCE_THRESHOLDS.at(-1)! + 1, 3, 1)?.fills.at(-1)).toEqual({ from: 1, to: 1 });
  });

  it("shows a battle told of by the levels there were before no further back than the first", () => {
    const state = updateFighter(camp, id, { experience: first, advances: 1 });
    const advances = [1, 1, 1].map((amount) => ({ statId: "toughness", amount }));
    const growth = growthModel({ fighterId: id, name: "Old Trui", takenOutBy: null, injuryId: null, died: false, experienceGained: first, advances }, state, ctx);
    expect(growth?.levels.every(({ label }) => !/-|−/u.test(label))).toBe(true);
    expect(growth?.fills.flatMap(({ from, to }) => [from, to]).every((share) => share >= 0 && share <= 1)).toBe(true);
  });

  it("is nothing for the dead, for one who learnt nothing, and for one no longer in the band", () => {
    expect(grown(5, 2, 0, { died: true })).toBeNull();
    expect(grown(5, 0)).toBeNull();
    expect(grown(5, 2, 0, { fighterId: "gone" })).toBeNull();
  });
});
