import { describe, expect, it } from "vitest";
import type { DrolleriesThere, Drollery } from "../../../src/domain/model/drollery";
import { drolleriesThere, turnedUp } from "../../../src/domain/model/drollery";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { AT_ONCE, FewAtATime } from "../../../src/rules/standard/drolleries";

const NONE = drolleriesThere(undefined);
const BATTLES = 400;
const rule = new FewAtATime(AT_ONCE);
const some = (count: number, more: Partial<Drollery> = {}): Drollery[] => Array.from({ length: count }, (_, index) => ({ id: `d${index}`, name: "", tells: "", chance: 0.3, ...more }));

/** Those there after each of so many battles. */
function campaign(drolleries: readonly Drollery[], battles = BATTLES): readonly (readonly string[])[] {
  const random = new SeededRandom(7);
  let there: DrolleriesThere = NONE;
  return Array.from({ length: battles }, (_, battle) => {
    const ids = rule.turnUp(drolleries, there, battle, random);
    there = turnedUp(there, ids, battle);
    return ids;
  });
}

describe("which drolleries turn up", () => {
  it("has a few of many at a time, now more, now fewer, and each of them now and then", () => {
    const seen = campaign(some(12));
    expect(Math.max(...seen.map(({ length }) => length))).toBe(AT_ONCE);
    expect(Math.min(...seen.map(({ length }) => length))).toBeLessThan(AT_ONCE);
    for (const { id } of some(12)) expect(seen.filter((ids) => ids.includes(id)).length, id).toBeGreaterThan(BATTLES / 20);
  });

  it("goes by the chance of each", () => {
    const [often, seldom] = some(2);
    const seen = campaign([{ ...often!, chance: 0.8 }, { ...seldom!, chance: 0.05 }]);
    const times = (id: string) => seen.filter((ids) => ids.includes(id)).length;
    expect(times("d0")).toBeGreaterThan(times("d1") * 3);
    expect(times("d1")).toBeGreaterThan(0);
  });

  it("has each stay for as long as it lasts, and be gone for a battle before it is back", () => {
    for (const [lasts, seen] of [[undefined, [1, 0, 1, 0]], [2, [1, 1, 0, 1, 1, 0]]] as const) {
      const certain = some(1, { chance: 1, ...(lasts ? { lasts } : {}) });
      expect(campaign(certain, seen.length).map(({ length }) => length)).toEqual(seen);
    }
  });

  it("keeps those there for good to the end, in nobody's place", () => {
    const forGood = some(5, { lasts: "for-good" });
    const others = some(12, { chance: 1 }).map((drollery) => ({ ...drollery, id: `other ${drollery.id}` }));
    const last = campaign([...forGood, ...others]).at(-1) ?? [];
    expect(last.filter((id) => id.startsWith("other"))).toHaveLength(AT_ONCE);
    for (const { id } of forGood) expect(last).toContain(id);
  });

  it("never has one that comes with another turn up by itself, nor keeps it from staying, and rolls no dice for it", () => {
    const [joke] = some(1, { chance: 0.5 });
    const stays: Drollery = { id: "stays", name: "", tells: "", follows: joke!.id, lasts: "for-good" };
    expect(campaign([joke!, stays])).toEqual(campaign([joke!]));
    expect(rule.turnUp([stays], { byChance: { stays: 0 }, switchedOn: [] }, BATTLES, new SeededRandom(1))).toEqual(["stays"]);
  });

  it("drops one that is no more in the game", () => {
    expect(rule.turnUp([], { byChance: { gone: 0 }, switchedOn: [] }, 1, new SeededRandom(1))).toEqual([]);
  });
});
