import { describe, expect, it } from "vitest";
import { changed, describeChange, readChange } from "../../../balance/changes/change.ts";

const CONTENT = {
  bands: [
    { id: "mob", recruits: [{ id: "archer", cost: 65, wage: { camp: 5, mission: 15 } }, { id: "leader", cost: 0 }] },
    { id: "company", recruits: [{ id: "archer", cost: 90, wage: { camp: 6, mission: 18 } }] },
  ],
  missions: [{ id: "gate", reward: [{ min: 100, max: 200 }] }, { id: "farm", reward: [{ min: 50, max: 75 }] }],
  drops: 0.5,
};
const as = (...changes: string[]) => changed(CONTENT, changes.map(readChange));

describe("a number of the content tried otherwise", () => {
  it("is found by the id of what it is of and the name of its field, and nothing else changes", () => {
    const after = as("gate.reward.0.max=300", "mob/archer.wage.mission=20");
    expect(after.missions[0]?.reward).toEqual([{ min: 100, max: 300 }]);
    expect(after.bands[0]?.recruits[0]).toEqual({ id: "archer", cost: 65, wage: { camp: 5, mission: 20 } });
    expect(after.bands[1]).toBe(CONTENT.bands[1]);
    expect(after.missions[1]).toBe(CONTENT.missions[1]);
    expect(CONTENT.missions[0]?.reward[0]?.max).toBe(200);
  });

  it("may be so many times what it was, in whole numbers where it was one, for everything that has it", () => {
    const after = as("*.reward.*.*=x1.5", "*/archer.cost=x0.5");
    expect(after.missions.map(({ reward }) => reward[0])).toEqual([{ min: 150, max: 300 }, { min: 75, max: 113 }]);
    expect(after.bands.map(({ recruits }) => recruits[0]?.cost)).toEqual([33, 45]);
  });

  it("is refused where nothing has it, where several things may be meant, or where it isn't one", () => {
    expect(() => as("pikeman.cost=10")).toThrow(/pikeman/);
    expect(() => as("mob/archer.price=10")).toThrow(/price/);
    expect(() => as("archer.cost=10")).toThrow(/mob\/archer, company\/archer/);
    expect(() => readChange("archer.cost")).toThrow();
    expect(() => readChange("archer.cost=many")).toThrow();
  });

  it("is said as it is typed", () => {
    for (const text of ["archer.cost=80", "mob/archer.wage.camp=x1.2", "*.reward.*.min=-5"]) expect(describeChange(readChange(text))).toBe(text);
  });
});
