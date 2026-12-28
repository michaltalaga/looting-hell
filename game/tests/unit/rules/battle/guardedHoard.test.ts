import { describe, expect, it } from "vitest";
import type { Point } from "../../../../src/domain/battle/point";
import type { Household } from "../../../../src/domain/model/battlefield";
import type { LootDefinition } from "../../../../src/domain/model/loot";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { allPlunder } from "../../../../src/rules/battle/tactics/allPlunder";
import { GUARDED_GROUND } from "../../../../src/rules/battle/tactics/guardedGround";
import { GuardedHoard } from "../../../../src/rules/battle/tactics/guardedHoard";
import { reachableFrom } from "../../../../src/rules/battle/tactics/openWays";
import { boardOf } from "../../support/battleFixtures";

const SEEDS = Array.from({ length: 20 }, (_, seed) => seed + 1);
const LOOT: readonly LootDefinition[] = [{ id: "cup", name: "Cup", kind: "item", price: 45, carried: { bulk: "pocket", prop: "cup", name: "the cup" } }];
const hoardOf = (count: number): Household => ({ count: { min: count, max: count }, goods: [{ loot: "cup", weight: 1 }] });
/** By them: no further than this many cells from where a group begins its round. */
const NEAR = 4;

const board = boardOf({ width: 36, depth: 36 });
const space = new HexSpace(board);
const entrance = GUARDED_GROUND.entrance(board, space, 6);
const [wayIn] = entrance as [Point];

function groundFor(seed: number, guards: number) {
  const watches = GUARDED_GROUND.watches(board, space, entrance, guards, new SeededRandom(seed));
  return { board, space, wayIn, watches, taken: watches.flatMap(({ posts }) => posts.map(({ at }) => at)), lying: [] as readonly Point[] };
}

describe("what the guards have by them", () => {
  it("lies near the groups, shared out among them, on nobody's post and in nobody's way", () => {
    for (const seed of SEEDS) {
      const ground = groundFor(seed, 6);
      const homes = ground.watches.map(({ round }) => round[0]!);
      const finds = new GuardedHoard(hoardOf(homes.length * 2), LOOT).finds(ground, new SeededRandom(seed));
      expect(finds).toHaveLength(homes.length * 2);
      for (const home of homes) expect(finds.filter(({ at }) => space.distance(at, home) <= NEAR).length).toBeGreaterThanOrEqual(2);
      for (const { at } of finds) expect(ground.taken.some((post) => space.sameCell(post, at))).toBe(false);
      const free = reachableFrom(wayIn, space).length;
      expect(reachableFrom(wayIn, space, Infinity, finds.map(({ at }) => at)).length).toBe(free - finds.length);
    }
  });

  it("is nothing where nobody keeps watch", () => {
    expect(new GuardedHoard(hoardOf(3), LOOT).finds({ ...groundFor(1, 3), watches: [] }, new SeededRandom(1))).toEqual([]);
  });
});

describe("things laid out by several plans", () => {
  it("lie each in a place of its own, under a number of its own", () => {
    const ground = groundFor(1, 3);
    const both = allPlunder(new GuardedHoard(hoardOf(5), LOOT), new GuardedHoard(hoardOf(5), LOOT)).finds(ground, new SeededRandom(3));
    expect(both).toHaveLength(10);
    expect(new Set(both.map(({ id }) => id)).size).toBe(10);
    expect(new Set(both.map(({ at }) => `${at.x} ${at.z}`)).size).toBe(10);
  });
});
