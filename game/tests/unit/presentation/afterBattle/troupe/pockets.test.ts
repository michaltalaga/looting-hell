import { describe, expect, it } from "vitest";
import { shareOut } from "../../../../../src/presentation/afterBattle/troupe/pockets";
import type { Dropped } from "../../../../../src/presentation/afterBattle/troupe/pockets";

const coin = (pieces: number) => ({ pieces, isCoin: true });
const relic = (pieces: number) => ({ pieces, isCoin: false });
const throws = (count: number) => Array.from({ length: count }, (_, at) => ({ by: `f${at % 3}`, at }));
const shares = (dropped: readonly Dropped[], kinds: number) => Array.from({ length: kinds }, (_, payment) => dropped.filter((each) => each.payment === payment).reduce((sum, { share }) => sum + share, 0));

describe("sharing out what is paid among the times a hand opens", () => {
  it.each([
    ["coin alone", [coin(80)], 6],
    ["relics alone", [relic(2)], 6],
    ["coin and relics", [coin(80), relic(1), relic(3)], 12],
    ["more relics than hands", [coin(80), relic(9)], 4],
    ["more kinds of coin than hands", [coin(8), coin(8), coin(8)], 2],
  ])("brings all of it into the chest: %s", (_, loot, hands) => {
    const dropped = shareOut(loot, throws(hands));
    for (const share of shares(dropped, loot.length)) expect(share).toBeCloseTo(1);
    expect(dropped.map(({ at }) => at)).toEqual(dropped.map(({ at }) => at).toSorted((a, b) => a - b));
  });

  it("throws relics in last, one a throw, so that they lie on the coin", () => {
    const dropped = shareOut([coin(80), relic(2)], throws(6));
    expect(dropped.map(({ payment }) => payment)).toEqual([0, 0, 0, 0, 1, 1]);
    expect(new Set(dropped.map(({ at }) => at)).size).toBe(6);
  });

  it("throws nothing where nobody can, or there is nothing to pay with", () => {
    expect(shareOut([coin(80)], [])).toEqual([]);
    expect(shareOut([], throws(4))).toEqual([]);
  });
});
