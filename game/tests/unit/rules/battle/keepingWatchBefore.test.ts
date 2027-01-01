import { describe, expect, it } from "vitest";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { GUARDED_GROUND } from "../../../../src/rules/battle/tactics/guardedGround";
import { keepingWatchBefore } from "../../../../src/rules/battle/tactics/keepingWatchBefore";
import { boardOf, obstacleOn } from "../../support/battleFixtures";

/** A gate at the far side, 6 m wide, its front towards whoever comes in. */
const GATE = { propId: "gate", at: { x: 18, z: 34 }, turn: 180 };
const board = boardOf({ width: 36, depth: 36, pieces: [GATE], obstacles: [{ ...obstacleOn({ x0: 15, z0: 33, x1: 21, z1: 35 }), footprint: { at: GATE.at, width: 6, depth: 2, turn: 180 } }] });
const space = new HexSpace(board);
const plan = keepingWatchBefore("gate", GUARDED_GROUND);
const entrance = plan.entrance(board, space, 6);

describe("keeping watch before a gate", () => {
  it("has the first of them stand right before it, one to either side, looking away from it", () => {
    for (const seed of [1, 2, 3]) {
      const [{ posts: [left, right] } = { posts: [] }] = plan.watches(board, space, entrance, 2, new SeededRandom(seed));
      for (const post of [left, right]) {
        expect(post?.at.z).toBeLessThan(33);
        expect(post?.at.z).toBeGreaterThan(30);
        expect(post?.facing.z).toBeLessThan(-0.9);
      }
      expect(Math.sign((left?.at.x ?? 0) - 18)).toBe(-Math.sign((right?.at.x ?? 0) - 18));
    }
  });

  it("never sends them on a round, and has what they keep by them", () => {
    const watches = plan.watches(board, space, entrance, 2, new SeededRandom(4));
    expect(watches[0]?.round).toHaveLength(1);
    expect(plan.prize({}, { board, space, entrance, watches }, new SeededRandom(4))?.at.z).toBeGreaterThan(26);
  });

  it("is theirs alone to keep, whatever they hear: the others go to see", () => {
    for (const seed of [1, 2, 3, 4, 5]) expect(plan.watches(board, space, entrance, 6, new SeededRandom(seed)).map(({ stays = false }) => stays)).toEqual([true, false]);
  });

  it("leaves the others where they would be, and all of them where there is no such thing", () => {
    const watches = (own: typeof plan, seed: number) => own.watches(board, space, entrance, 6, new SeededRandom(seed));
    const placed = (own: typeof plan) => watches(own, 5).slice(1).map(({ posts, round }) => ({ posts, round }));
    expect(placed(plan)).toEqual(placed(GUARDED_GROUND));
    expect(watches(keepingWatchBefore("well", GUARDED_GROUND), 5)).toEqual(watches(GUARDED_GROUND, 5));
  });
});
