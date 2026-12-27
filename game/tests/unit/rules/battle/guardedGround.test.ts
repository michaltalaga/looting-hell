import { describe, expect, it } from "vitest";
import { doorsOf } from "../../../../src/domain/battle/doors";
import { covers } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { GUARDED_GROUND } from "../../../../src/rules/battle/tactics/guardedGround";
import { StandardTacticalRules } from "../../../../src/rules/battle/tactics/standardTacticalRules";
import { boardOf, fighterOf, obstacleOn } from "../../support/battleFixtures";
import { housed } from "../../support/houses";

const SEEDS = Array.from({ length: 20 }, (_, seed) => seed);
const BAND = 8;

const board = boardOf({ width: 36, depth: 36 });
const space = new HexSpace(board);
const entrance = GUARDED_GROUND.entrance(board, space, BAND);
const distinct = (cells: readonly Point[]) => new Set(cells.map(({ x, z }) => `${x},${z}`)).size;

describe("where the band comes in", () => {
  it("is together in the strip along the south edge, each on a cell of their own", () => {
    expect(distinct(entrance)).toBe(BAND);
    for (const { z } of entrance) expect(z).toBeLessThan(4.5);
    for (const one of entrance) expect(Math.min(...entrance.filter((other) => other !== one).map((other) => space.distance(one, other)))).toBe(1);
  });

  it("takes in the nearest cells round a strip too small for it, and is nowhere on a board without one", () => {
    const narrow = boardOf({ deployment: [{ x0: 9, z0: 1, x1: 11, z1: 2 }] });
    expect(distinct(GUARDED_GROUND.entrance(narrow, new HexSpace(narrow), 10))).toBe(10);
    expect(GUARDED_GROUND.entrance(boardOf({ deployment: [] }), space, 3)).toEqual([]);
  });
});

describe("where they keep watch", () => {
  it.each([1, 3, 4, 7])("is in small groups, %i in all, out of whose sight the band comes in", (guards) => {
    const rules = new StandardTacticalRules();
    for (const seed of SEEDS) {
      const posts = GUARDED_GROUND.posts(board, space, entrance, guards, new SeededRandom(seed));
      const all = posts.flat();
      expect(distinct(all.map(({ at }) => at))).toBe(guards);
      for (const group of posts) expect(group.length).toBeLessThanOrEqual(3);
      const alone = posts.filter((group) => group.length === 1);
      expect(alone.length).toBe(guards === 1 ? 1 : 0);
      for (const { at, facing } of all) {
        const watcher = fighterOf("x", "north", { at, facing });
        for (const spot of entrance) expect(rules.notices(watcher, fighterOf("a", "south", { at: spot }), space, false)).toBe(false);
      }
    }
  });

  it("is the further off the larger the ground, so that there is a way to walk before anybody is met", () => {
    const nearestOn = (depth: number) => {
      const ground = boardOf({ width: 36, depth });
      const cells = new HexSpace(ground);
      const wayIn = GUARDED_GROUND.entrance(ground, cells, BAND);
      const posts = SEEDS.flatMap((seed) => GUARDED_GROUND.posts(ground, cells, wayIn, 7, new SeededRandom(seed)).flat());
      return Math.min(...posts.flatMap(({ at }) => wayIn.map((spot) => cells.distance(at, spot))));
    };
    expect(nearestOn(80)).toBeGreaterThan(nearestOn(36) * 1.5);
  });

  it("isn't behind walls nobody comes through", () => {
    const divided = boardOf({ width: 36, depth: 36, obstacles: [obstacleOn({ x0: 0, z0: 24, x1: 36, z1: 25 })] });
    const parted = new HexSpace(divided);
    for (const seed of SEEDS) {
      for (const { at } of GUARDED_GROUND.posts(divided, parted, GUARDED_GROUND.entrance(divided, parted, BAND), 6, new SeededRandom(seed)).flat()) expect(at.z).toBeLessThan(24);
    }
  });

  it("is as far off as it can be on ground too small for more", () => {
    const small = boardOf({ width: 12, depth: 12 });
    const tight = new HexSpace(small);
    const way = GUARDED_GROUND.entrance(small, tight, 3);
    const posts = GUARDED_GROUND.posts(small, tight, way, 4, new SeededRandom(1)).flat();
    expect(posts).toHaveLength(4);
    for (const { at } of posts) expect(at.z).toBeGreaterThan(5);
  });

  it("is inside a house for one group, where there is one far enough in, each looking to a door of it", () => {
    const { board: withHouse } = housed({ width: 40, depth: 50 });
    const rooms = new HexSpace(withHouse);
    const wayIn = GUARDED_GROUND.entrance(withHouse, rooms, BAND);
    const isInside = ({ at }: { readonly at: Point }) => covers(withHouse.floors[0]!, at);
    const looksToDoor = ({ at, facing }: { readonly at: Point; readonly facing: Point }) => doorsOf(withHouse).some(({ ground: { at: door } }) => (door.x - at.x) * facing.x + (door.z - at.z) * facing.z > 0);
    for (const seed of SEEDS) {
      const [first] = GUARDED_GROUND.posts(withHouse, rooms, wayIn, 7, new SeededRandom(seed));
      expect(first).toHaveLength(3);
      expect(first!.every(isInside)).toBe(true);
      expect(first!.every(looksToDoor)).toBe(true);
    }
  });

  it("is nowhere near a house right where the band comes in", () => {
    const { board: atTheEdge } = housed({ width: 40, depth: 50, deployment: [{ x0: 5, z0: 18, x1: 35, z1: 21 }] });
    const rooms = new HexSpace(atTheEdge);
    const posts = GUARDED_GROUND.posts(atTheEdge, rooms, GUARDED_GROUND.entrance(atTheEdge, rooms, BAND), 6, new SeededRandom(1)).flat();
    for (const { at } of posts) expect(covers(atTheEdge.floors[0]!, at)).toBe(false);
  });
});
