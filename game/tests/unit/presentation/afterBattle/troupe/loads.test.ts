import { describe, expect, it } from "vitest";
import { loadsOf } from "../../../../../src/presentation/afterBattle/troupe/loads";
import type { Found } from "../../../../../src/presentation/afterBattle/troupe/loads";
import { sellAll } from "../../../../../src/presentation/afterBattle/troupe/sale";

const large = (by: string | null): Found => ({ by, inArms: true });
const small = (by: string | null): Found => ({ by, inArms: false });
const band = (...ids: readonly string[]) => ids.map((id) => ({ id, fell: false, hasMoves: true }));

describe("what everybody has on them as they are lined up", () => {
  it("is what each carried out: a large thing in their arms, small ones in their pockets", () => {
    const { of, brings, lying } = loadsOf([large("a"), small("b"), small("a"), small("b")], band("a", "b", "c"), null);
    expect([...of]).toEqual([["a", { inArms: 0, pockets: [2] }], ["b", { inArms: null, pockets: [1, 3] }]]);
    expect([brings, lying]).toEqual([null, []]);
  });

  it("gives a large thing to somebody else where whoever had it brings the client theirs, and lays it on the pile where nobody has their arms free", () => {
    const finds = [large("a"), large("b")];
    const helped = loadsOf(finds, band("a", "b", "c"), { broughtBy: "a" });
    expect(helped.brings).toBe("a");
    expect(helped.of.get("c")).toEqual({ inArms: 0, pockets: [] });
    expect(helped.of.get("b")).toEqual({ inArms: 1, pockets: [] });
    const alone = loadsOf(finds, band("a", "b"), { broughtBy: "a" });
    expect([alone.of.get("b"), alone.lying]).toEqual([{ inArms: 1, pockets: [] }, [0]]);
  });

  it("is on nobody who fell, nor in arms that have none of the moves for it", () => {
    const { of, lying } = loadsOf([large("fallen"), small("fallen"), large("dog")], [{ id: "fallen", fell: true, hasMoves: true }, { id: "dog", fell: false, hasMoves: false }], null);
    expect(of.get("fallen")).toBeUndefined();
    expect(of.get("dog")).toEqual({ inArms: null, pockets: [1] });
    expect(lying.toSorted((a, b) => a - b)).toEqual([0, 2]);
  });

  it("has somebody bring the client what they asked for, though it isn't known who had it, and nothing brought by nobody", () => {
    expect(loadsOf([], band("a", "b"), { broughtBy: null }).brings).toBe("a");
    expect(loadsOf([], [{ id: "a", fell: true, hasMoves: true }], { broughtBy: "a" }).brings).toBeNull();
  });
});

describe("the sale of what lies on the pile", () => {
  const thrown = (find: number, at: number) => ({ find, at, by: "a", fromArms: false });

  it("begins once all of it lies there, the last on top first, one after another", () => {
    const sold = sellAll([4], [thrown(0, 2), thrown(1, 3)], 0);
    expect(sold.map(({ find }) => find)).toEqual([1, 0, 4]);
    const times = sold.map(({ at }) => at);
    expect(times[0]).toBeGreaterThan(3);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
    expect(sellAll([], [thrown(0, 2)], 10)[0]!.at).toBeGreaterThan(10);
  });

  it("takes no longer for a great many than it is given", () => {
    const sold = sellAll([], Array.from({ length: 40 }, (_, find) => thrown(find, 0)), 0);
    expect(sold.at(-1)!.at - sold[0]!.at).toBeLessThan(9);
  });
});
