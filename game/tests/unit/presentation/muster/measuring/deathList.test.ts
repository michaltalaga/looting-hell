import { describe, expect, it } from "vitest";
import { DeathList } from "../../../../../src/presentation/muster/measuring/deathList";

/** His page once he has put right all he had to, as these went, one team after another. */
const pageAfter = (...teams: readonly (readonly string[])[]) => {
  const list = new DeathList();
  for (const team of teams) list.bringUpToDate(team);
  return list.entries.map(({ id, isCrossedOut }) => (isCrossedOut ? `not ${id}` : id));
};

describe("The Undertaker's page", () => {
  it("has nobody on it whom he hasn't measured", () => {
    const list = new DeathList();
    expect(list.toCorrect(["a"])).toBeNull();
    expect(list.toMeasure(["a", "b"])).toEqual(["a", "b"]);
    list.measures("a");
    expect(list.toMeasure(["a", "b"])).toEqual(["b"]);
    expect(list.toCorrect(["a", "b"])).toEqual({ id: "a", by: "writing" });
  });

  it("strikes out whoever stays after all, and is right again after that", () => {
    const list = new DeathList();
    list.bringUpToDate(["a", "b"]);
    expect(list.toCorrect(["a", "b"])).toBeNull();
    expect(list.toCorrect(["b"])).toEqual({ id: "a", by: "crossing out" });
    list.crossOut("a");
    expect(list.toCorrect(["b"])).toBeNull();
  });

  it("strikes out before it takes down anybody new", () => {
    const list = new DeathList();
    list.bringUpToDate(["a"]);
    list.measures("b");
    expect(list.toCorrect(["b"])?.by).toBe("crossing out");
  });

  it("has whoever goes after all once more, unmeasured, and struck out no more than once however often they change their mind", () => {
    expect(pageAfter(["a"], [], ["a"])).toEqual(["not a", "a"]);
    expect(pageAfter(["a"], [], ["a"], [], ["a", "b"])).toEqual(["not a", "a", "b"]);
    const list = new DeathList();
    list.bringUpToDate(["a"]);
    list.bringUpToDate([]);
    expect(list.toMeasure(["a"])).toEqual([]);
  });
});
