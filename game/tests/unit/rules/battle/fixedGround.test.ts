import { describe, expect, it } from "vitest";
import type { SceneryPiece } from "../../../../src/domain/battle/board";
import { obstaclesOf } from "../../../../src/domain/battle/board";
import { areNearer, covers, footprintOver } from "../../../../src/domain/battle/footprint";
import type { FixedGround, PropRule } from "../../../../src/domain/model/battlefield";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { FreeSeating } from "../../../../src/rules/battle/free/freeSeating";
import { FreeSpace } from "../../../../src/rules/battle/free/freeSpace";
import { GUARDED_GROUND } from "../../../../src/rules/battle/tactics/guardedGround";
import { keptPosts } from "../../../../src/rules/battle/tactics/keptPosts";
import { LayoutBoardGenerator } from "../../../../src/rules/battlefield/layoutBoardGenerator";
import { OPEN_LAYOUT } from "../../../../src/rules/battlefield/layouts";
import { scatter } from "../../../../src/rules/battlefield/placements";
import { waysAcross } from "../../../../src/rules/battlefield/waysAcross";
import { propOf, terrainOf } from "../../support/battleFixtures";

const SEEDS = Array.from({ length: 12 }, (_, seed) => seed);
/** A gate over the whole far side of the field, with a way through in its middle. */
const GATE = propOf("gate", { width: 24, depth: 4, height: 8 }, { cover: "heavy", feet: [{ width: 10, depth: 4, right: 7, front: 0 }, { width: 10, depth: 4, right: -7, front: 0 }] });
const PROPS = [GATE, propOf("rock"), propOf("cage")];
const rocks = (count: number): PropRule => ({ prop: "rock", count: { min: count, max: count }, place: "scatter" });
const LEFT = { x0: 0, z0: 6, x1: 6, z1: 18 };
const FIXED: FixedGround = {
  waysLead: 24,
  landmarks: [{ prop: "gate", at: { x: 12, z: 28 }, turn: 180 }, { prop: "cage", at: { x: 17, z: 21 }, turn: 30 }],
  road: { width: 3, through: [{ x: 12, z: 0 }, { x: 9, z: 12 }, { x: 12, z: 30 }] },
  patches: [{ name: "left", area: LEFT, props: [rocks(4)] }],
  watches: [
    [{ posts: [{ at: { x: 10, z: 22 }, turn: 0, foe: "porter" }, { at: { x: 14, z: 22 }, turn: 90 }] }],
    [{ posts: [{ at: { x: 4, z: 20 }, turn: 180 }], round: [{ x: 4, z: 14 }] }, { posts: [{ at: { x: 20, z: 20 }, turn: 0 }] }],
  ],
};
const TERRAIN = terrainOf({ size: { width: 24, depth: 30 }, fixed: FIXED, props: [] });
const generator = new LayoutBoardGenerator({ layouts: { open: OPEN_LAYOUT }, placements: { scatter }, requirements: [waysAcross((draft) => new FreeSpace(draft, 0.6))], seatingOf: () => new FreeSeating() });
const boardFrom = (seed: number, terrain = TERRAIN) => generator.generate(terrain, PROPS, new SeededRandom(seed));
const standing = (pieces: readonly SceneryPiece[], prop: string) => pieces.filter(({ propId }) => propId === prop);

describe("a battlefield with something fixed on it", () => {
  it("has that in the same place every time, and the rest elsewhere each time", () => {
    const boards = SEEDS.map((seed) => boardFrom(seed));
    for (const { pieces } of boards) expect(pieces.slice(0, 2)).toEqual(FIXED.landmarks.map(({ prop, at, turn }) => ({ propId: prop, at, turn })));
    expect(new Set(boards.map(({ pieces }) => JSON.stringify(standing(pieces, "rock")))).size).toBe(SEEDS.length);
  });

  it("throws for a patch's own props within that patch, and for the others all over it", () => {
    const everywhere = { ...TERRAIN, fixed: { ...FIXED, patches: [] }, props: [rocks(8)] };
    for (const seed of SEEDS) {
      const { pieces } = boardFrom(seed);
      expect(standing(pieces, "rock").length).toBeGreaterThan(0);
      for (const { at } of standing(pieces, "rock")) expect(covers(footprintOver(LEFT), at)).toBe(true);
    }
    expect(SEEDS.flatMap((seed) => standing(boardFrom(seed, everywhere).pieces, "rock")).some(({ at }) => at.x > 14)).toBe(true);
  });

  it("puts nothing on its road, nor where its guards stand or go", () => {
    const full = { ...TERRAIN, props: [rocks(60)] };
    for (const seed of SEEDS) {
      const { surfaces, obstacles } = boardFrom(seed, full);
      const kept = [...surfaces.map(({ area }) => footprintOver(area)), ...FIXED.watches.flat().flatMap(({ posts, round = [] }) => [...posts.map(({ at }) => at), ...round]).map((at) => ({ at, width: 1, depth: 1, turn: 0 }))];
      for (const { footprint } of obstacles.slice(3)) expect(kept.some((ground) => areNearer(ground, footprint, -1e-6))).toBe(false);
    }
  });

  it("has a road that leads from one spot to the next without a break", () => {
    const paving = boardFrom(1).surfaces.map(({ area }) => area);
    expect([paving[0]!.z0, paving.at(-1)!.z1]).toEqual([0, 30]);
    for (const [index, { z1, x0, x1 }] of paving.slice(0, -1).entries()) {
      const next = paving[index + 1]!;
      expect(next.z0).toBeCloseTo(z1);
      expect(Math.min(x1, next.x1) - Math.max(x0, next.x0)).toBeGreaterThan(2);
    }
    const bend = paving.find(({ z0, z1 }) => z0 <= 12 && z1 >= 12)!;
    expect((bend.x0 + bend.x1) / 2).toBeCloseTo(9, 1);
  });

  it("can be walked over to where its ways lead, and through a gate between its two sides", () => {
    for (const seed of SEEDS) {
      const board = boardFrom(seed);
      const space = new FreeSpace(board);
      const reached = space.joinedTo([space.cellAt({ x: 12, z: 2 })!], () => true);
      expect(reached).toHaveLength(space.cells.length);
      expect(space.isOpen({ x: 12, z: 28 })).toBe(true);
      expect([3, 21].map((x) => space.isOpen({ x, z: 28 }))).toEqual([false, false]);
    }
  });
});

describe("a prop that stands on several feet", () => {
  it("is in the way at each of them, wherever it is turned, and not between", () => {
    const sides = obstaclesOf(GATE, { x: 12, z: 12 }, 90, 0);
    expect(sides).toHaveLength(2);
    expect(sides.map(({ footing }) => footing !== null)).toEqual([true, true]);
    const isUnder = (x: number, z: number) => sides.some(({ footprint }) => covers(footprint, { x, z }));
    expect([isUnder(12, 5), isUnder(12, 12), isUnder(12, 19), isUnder(5, 12)]).toEqual([true, false, true, false]);
  });
});

describe("guards with posts kept for them", () => {
  const plan = keptPosts(FIXED.watches, GUARDED_GROUND);
  const board = boardFrom(1);
  const space = new FreeSpace(board);
  const watches = SEEDS.map((seed) => plan.watches(board, space, plan.entrance(board, space, 3), 2, new SeededRandom(seed)));

  it("stand there in one of the ways there are, thrown for, looking where each post says", () => {
    const [first, second] = [watches.filter((ways) => ways.length === 1), watches.filter((ways) => ways.length === 2)];
    expect(Math.min(first.length, second.length)).toBeGreaterThan(0);
    const [porter, beside] = first[0]![0]!.posts;
    expect(porter!.keptFor).toBe("porter");
    expect([porter!.at, beside!.at].map(({ x, z }) => [Math.round(x), Math.round(z)])).toEqual([[10, 22], [14, 22]]);
    expect([porter!.facing.x, porter!.facing.z, beside!.facing.x, beside!.facing.z].map((share) => Math.round(share))).toEqual([0, 1, 1, 0]);
  });

  it("stay there, but for those who have a round to walk", () => {
    const [walking, staying] = watches.find((ways) => ways.length === 2)!;
    expect(walking!.round).toHaveLength(2);
    expect(walking!.round[0]).toEqual(walking!.posts[0]!.at);
    expect(staying!.round).toEqual([staying!.posts[0]!.at]);
  });

  it("leaves where the band comes in and goes out to the plan under it", () => {
    const entrance = plan.entrance(board, space, 3);
    expect(entrance).toEqual(GUARDED_GROUND.entrance(board, space, 3));
    expect(plan.wayOut(board, space, entrance)).toEqual(GUARDED_GROUND.wayOut(board, space, entrance));
  });
});
