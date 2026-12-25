import { describe, expect, it } from "vitest";
import { shareOut } from "../../../../../src/presentation/afterBattle/troupe/pockets";
import type { Dropped } from "../../../../../src/presentation/afterBattle/troupe/pockets";

const isCoin = (lootId: string) => lootId.endsWith("coin");
const throws = (count: number) => Array.from({ length: count }, (_, at) => ({ by: `f${at % 3}`, at }));
const shares = (dropped: readonly Dropped[], kinds: number) => Array.from({ length: kinds }, (_, spoil) => dropped.filter((each) => each.spoil === spoil).reduce((sum, { share }) => sum + share, 0));

describe("sharing the loot out among everybody's pockets", () => {
  it.each([
    ["coin alone", [{ lootId: "coin", pieces: 80 }], 6],
    ["relics alone", [{ lootId: "toe", pieces: 2 }], 6],
    ["coin and relics", [{ lootId: "coin", pieces: 80 }, { lootId: "toe", pieces: 1 }, { lootId: "cloak", pieces: 3 }], 12],
    ["more relics than hands", [{ lootId: "coin", pieces: 80 }, { lootId: "toe", pieces: 9 }], 4],
    ["more kinds of coin than hands", [{ lootId: "coin", pieces: 8 }, { lootId: "other-coin", pieces: 8 }, { lootId: "third-coin", pieces: 8 }], 2],
  ])("brings all of it into the chest: %s", (_, loot, hands) => {
    const dropped = shareOut(loot, throws(hands), isCoin);
    for (const share of shares(dropped, loot.length)) expect(share).toBeCloseTo(1);
    expect(dropped.map(({ at }) => at)).toEqual(dropped.map(({ at }) => at).toSorted((a, b) => a - b));
  });

  it("throws relics in last, one a throw, so that they lie on the coin", () => {
    const dropped = shareOut([{ lootId: "coin", pieces: 80 }, { lootId: "toe", pieces: 2 }], throws(6), isCoin);
    expect(dropped.map(({ spoil }) => spoil)).toEqual([0, 0, 0, 0, 1, 1]);
    expect(new Set(dropped.map(({ at }) => at)).size).toBe(6);
  });

  it("throws nothing where nobody can, or nothing was carried off", () => {
    expect(shareOut([{ lootId: "coin", pieces: 80 }], [], isCoin)).toEqual([]);
    expect(shareOut([], throws(4), isCoin)).toEqual([]);
  });
});
