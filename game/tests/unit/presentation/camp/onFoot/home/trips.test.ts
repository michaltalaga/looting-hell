import { describe, expect, it } from "vitest";
import type { Brought, Hands } from "../../../../../../src/presentation/camp/onFoot/home/trips";
import { AT_ONCE, tripsOf } from "../../../../../../src/presentation/camp/onFoot/home/trips";

const toGrave = (grave: number): Brought => ({ id: `dead${grave}`, grave, marker: "cross" });
const toBed = (bed: number): Brought => ({ id: `hurt${bed}`, bed: { x: bed, z: 0, turn: 0 } });

const idsOf = (brought: readonly Brought[], inHell: Hands["inHell"]) => tripsOf(brought, { inHell, inCamp: [], areReady: false }).map((trip) => trip.brought.id);

describe("who is brought home by whom", () => {
  it("has two carry each, those in Hell together, and one of each only where both are left over", () => {
    const trips = tripsOf([toBed(0), toBed(1), toBed(2)], { inHell: ["a", "b", "c"], inCamp: ["d", "e", "f"], areReady: false });
    expect(trips.map(({ bearers }) => [bearers.front, bearers.rear])).toEqual([["a", "b"], ["d", "e"], ["c", "f"]]);
    expect(trips.map(({ isFetched }) => isFetched)).toEqual([false, true, true]);
  });

  it("leaves the first of them behind when there are too few hands, and carries no more at once than can lie at the gate", () => {
    expect(idsOf([toBed(0), toBed(1), toBed(2)], ["a", "b", "c"])).toEqual(["hurt2"]);
    const many = Array.from({ length: AT_ONCE + 2 }, (_, bed) => toBed(bed));
    expect(idsOf(many, many.flatMap((_, pair) => [`front${pair}`, `rear${pair}`]))).toHaveLength(AT_ONCE);
  });

  it("has those whose bearers stand ready at the gate go first, and beds and graves each still be reached in the order given", () => {
    const brought = [toBed(0), toGrave(0), toBed(1)];
    const hands = { inHell: ["a", "b"], inCamp: ["c", "d", "e", "f"], areReady: true };
    const trips = tripsOf(brought, hands);
    expect(trips.map(({ bearers }) => bearers.front)).toEqual(["c", "e", "a"]);
    expect(trips.filter(({ brought: each }) => "bed" in each).map(({ brought: each }) => each.id)).toEqual(["hurt0", "hurt1"]);
  });
});
