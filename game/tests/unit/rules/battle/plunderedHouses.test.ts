import { describe, expect, it } from "vitest";
import { floorsOf } from "../../../../src/domain/battle/board";
import { isInPassage } from "../../../../src/domain/battle/passages";
import type { Point } from "../../../../src/domain/battle/point";
import { isOnFloor } from "../../../../src/domain/battle/storeys";
import type { Household } from "../../../../src/domain/model/battlefield";
import type { LootDefinition } from "../../../../src/domain/model/loot";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { reachableFrom } from "../../../../src/rules/battle/tactics/openWays";
import { PlunderedHouses } from "../../../../src/rules/battle/tactics/plunderedHouses";
import { HOUSE, housed } from "../../support/houses";

const { board, at } = housed();
const space = new HexSpace(board);
const IN = at(-6.5, 0);
const LOOT: readonly LootDefinition[] = [
  { id: "coin", name: "Coin", kind: "currency", carried: { bulk: "hands", prop: "chest", name: "the chest" } },
  { id: "cup", name: "Cup", kind: "item", price: 45, carried: { bulk: "pocket", prop: "cup", name: "the cup" } },
  { id: "toe", name: "Toe", kind: "item", price: 250 },
];
const HOUSEHOLD: Household = { count: { min: 3, max: 5 }, goods: [{ loot: "cup", weight: 3 }, { loot: "coin", weight: 1, amount: { min: 40, max: 90 } }] };
const TRIES = Array.from({ length: 30 }, (_, seed) => seed + 1);

const findsIn = (household: Household | undefined, seed: number, taken: readonly Point[] = []) => new PlunderedHouses([{ ...HOUSE, ...(household ? { household } : {}) }], LOOT).finds({ board, space, wayIn: IN, watches: [], taken, lying: [] }, new SeededRandom(seed));

describe("what there is to be taken in houses", () => {
  it("lies on their floors, as much as whoever lives there has, each thing on a hex of its own and in nobody's way", () => {
    const [piece] = board.pieces;
    const floors = floorsOf(HOUSE.house!, piece!);
    const open = reachableFrom(IN, space).length;
    const counts = new Set<number>();
    for (const seed of TRIES) {
      const finds = findsIn(HOUSEHOLD, seed);
      counts.add(finds.length);
      expect(new Set(finds.map(({ id }) => id)).size).toBe(finds.length);
      expect(new Set(finds.map((find) => `${find.at.x} ${find.at.z}`)).size).toBe(finds.length);
      for (const find of finds) {
        expect(floors.some((floor) => isOnFloor(floor, find.at))).toBe(true);
        expect(isInPassage(board, space, find.at)).toBe(false);
        expect([find.carrierId, find.isKnown ?? false]).toEqual([null, false]);
      }
      // All else can still be walked to with none of it taken.
      expect(reachableFrom(IN, space, Infinity, finds.map((find) => find.at)).length).toBe(open - finds.length);
    }
    expect([...counts].toSorted((a, b) => a - b)).toEqual([3, 4, 5]);
  });

  it("is worth its price, and a chest as much as there is in it", () => {
    const all = TRIES.flatMap((seed) => findsIn(HOUSEHOLD, seed));
    const cups = all.filter(({ lootId }) => lootId === "cup");
    const chests = all.filter(({ lootId }) => lootId === "coin");
    expect(cups.length).toBeGreaterThan(chests.length);
    expect(new Set(cups.map(({ worth, amount, bulk, propId }) => [worth, amount, bulk, propId].join()))).toEqual(new Set(["45,1,pocket,cup"]));
    for (const { amount, worth } of chests) {
      expect(worth).toBe(amount);
      expect(amount).toBeGreaterThanOrEqual(40);
      expect(amount).toBeLessThanOrEqual(90);
    }
  });

  it("is the same each time for the same roll of the dice, and leaves alone the hexes others are to stand on", () => {
    const [first] = findsIn(HOUSEHOLD, 7);
    expect(findsIn(HOUSEHOLD, 7)[0]).toEqual(first);
    for (const find of findsIn(HOUSEHOLD, 7, [first!.at])) expect(space.sameCell(find.at, first!.at)).toBe(false);
  });

  it("is nothing where nobody lives, or for what can't be carried", () => {
    expect(findsIn(undefined, 1)).toEqual([]);
    expect(findsIn({ count: { min: 2, max: 2 }, goods: [{ loot: "toe", weight: 1 }] }, 1)).toEqual([]);
  });
});
