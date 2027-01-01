import { describe, expect, it } from "vitest";
import type { Board } from "../../../../src/domain/battle/board";
import { doorsOf } from "../../../../src/domain/battle/doors";
import { covers, distanceTo } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import type { Watch } from "../../../../src/domain/battle/ports/openingPlan";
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
const watchesOn = (ground: Board, cells: HexSpace, wayIn: readonly Point[], guards: number, seed: number) => GUARDED_GROUND.watches(ground, cells, wayIn, guards, new SeededRandom(seed));
const groupsOn = (...on: Parameters<typeof watchesOn>) => watchesOn(...on).map(({ posts }) => posts);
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
      const posts = groupsOn(board, space, entrance, guards, seed);
      const all = posts.flat();
      expect(distinct(all.map(({ at }) => at))).toBe(guards);
      for (const group of posts) expect(group.length).toBeLessThanOrEqual(3);
      const alone = posts.filter((group) => group.length === 1);
      expect(alone.length).toBe(guards === 1 ? 1 : 0);
      for (const { at, facing } of all) {
        const watcher = fighterOf("x", "north", { at, facing });
        for (const spot of entrance) expect(rules.notices(watcher, spot, space)).toBeNull();
      }
    }
  });

  it("is the further off the larger the ground, so that there is a way to walk before anybody is met", () => {
    const nearestOn = (depth: number) => {
      const ground = boardOf({ width: 36, depth });
      const cells = new HexSpace(ground);
      const wayIn = GUARDED_GROUND.entrance(ground, cells, BAND);
      const posts = SEEDS.flatMap((seed) => groupsOn(ground, cells, wayIn, 7, seed).flat());
      return Math.min(...posts.flatMap(({ at }) => wayIn.map((spot) => cells.distance(at, spot))));
    };
    expect(nearestOn(80)).toBeGreaterThan(nearestOn(36) * 1.5);
  });

  it("isn't behind walls nobody comes through", () => {
    const divided = boardOf({ width: 36, depth: 36, obstacles: [obstacleOn({ x0: 0, z0: 24, x1: 36, z1: 25 })] });
    const parted = new HexSpace(divided);
    for (const seed of SEEDS) {
      for (const { at } of groupsOn(divided, parted, GUARDED_GROUND.entrance(divided, parted, BAND), 6, seed).flat()) expect(at.z).toBeLessThan(24);
    }
  });

  it("is as far off as it can be on ground too small for more", () => {
    const small = boardOf({ width: 12, depth: 12 });
    const tight = new HexSpace(small);
    const way = GUARDED_GROUND.entrance(small, tight, 3);
    const posts = groupsOn(small, tight, way, 4, 1).flat();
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
      const [first] = groupsOn(withHouse, rooms, wayIn, 7, seed);
      expect(first).toHaveLength(3);
      expect(first!.every(isInside)).toBe(true);
      expect(first!.every(looksToDoor)).toBe(true);
    }
  });

  it("is nowhere near a house right where the band comes in", () => {
    const { board: atTheEdge } = housed({ width: 40, depth: 50, deployment: [{ x0: 5, z0: 18, x1: 35, z1: 21 }] });
    const rooms = new HexSpace(atTheEdge);
    const posts = groupsOn(atTheEdge, rooms, GUARDED_GROUND.entrance(atTheEdge, rooms, BAND), 6, 1).flat();
    for (const { at } of posts) expect(covers(atTheEdge.floors[0]!, at)).toBe(false);
  });
});

describe("who stays whatever they hear", () => {
  const stayOn = (ground: Board, cells: HexSpace, guards: number, seed: number) => watchesOn(ground, cells, GUARDED_GROUND.entrance(ground, cells, BAND), guards, seed);

  it("is one group of several: the one in a house, or else the one furthest in", () => {
    const { board: withHouse } = housed({ width: 40, depth: 50 });
    const rooms = new HexSpace(withHouse);
    for (const seed of SEEDS) {
      expect(stayOn(withHouse, rooms, 7, seed).map(({ stays = false }) => stays)).toEqual([true, false, false]);
      const open = stayOn(board, space, 7, seed);
      const far = ({ round: [home] }: Watch) => space.distance(home as Point, entrance[0] as Point);
      expect(open.filter(({ stays }) => stays).map(far)).toEqual([Math.max(...open.map(far))]);
    }
  });

  it("is nobody where all of them are together", () => {
    for (const seed of SEEDS) expect(stayOn(board, space, 3, seed).some(({ stays }) => stays)).toBe(false);
  });
});

describe("the round a group walks", () => {
  it("goes from where they stand over other spots out of sight of where the band comes in, each a short walk from the last", () => {
    const rules = new StandardTacticalRules();
    for (const seed of SEEDS) {
      for (const { posts, round } of watchesOn(board, space, entrance, 7, seed)) {
        expect(distinct(round)).toBe(3);
        expect(posts.map(({ at }) => at)).toContainEqual(round[0]);
        for (const [index, stop] of round.entries()) {
          const next = round[(index + 1) % round.length] as Point;
          expect(space.distance(stop, next)).toBeGreaterThanOrEqual(6);
          expect(space.distance(stop, next)).toBeLessThanOrEqual(11);
          const guard = fighterOf("x", "north", { at: stop, facing: { x: 0, z: -1 } });
          expect(entrance.some((spot) => rules.notices(guard, spot, space))).toBe(false);
        }
      }
    }
  });

  it("is one place alone for those who keep a house, inside it, and leads nobody else into one", () => {
    const { board: withHouse } = housed({ width: 40, depth: 50 });
    const rooms = new HexSpace(withHouse);
    const wayIn = GUARDED_GROUND.entrance(withHouse, rooms, BAND);
    for (const seed of SEEDS) {
      const [inside, ...outside] = watchesOn(withHouse, rooms, wayIn, 7, seed);
      expect(inside!.round).toHaveLength(1);
      expect(covers(withHouse.floors[0]!, inside!.round[0]!)).toBe(true);
      for (const stop of outside.flatMap(({ round }) => round.slice(1))) expect(covers(withHouse.floors[0]!, stop)).toBe(false);
    }
  });

  it("is where they stand alone where there is nowhere to go", () => {
    const small = boardOf({ width: 6, depth: 8 });
    const tight = new HexSpace(small);
    for (const { round } of watchesOn(small, tight, GUARDED_GROUND.entrance(small, tight, 3), 4, 1)) expect(round).toHaveLength(1);
  });
});

describe("where what the band has come for lies", () => {
  const prizeOn = (ground: Board, cells: HexSpace, wayIn: readonly Point[], guards: number, seed: number) => {
    const random = new SeededRandom(seed);
    const watches = GUARDED_GROUND.watches(ground, cells, wayIn, guards, random);
    return { watches, prize: GUARDED_GROUND.prize({}, { board: ground, space: cells, entrance: wayIn, watches }, random)?.at ?? expect.fail("There is a place for it") };
  };

  it("is near the group furthest in, on nobody's post nor in the way of their round", () => {
    for (const seed of SEEDS) {
      const { watches, prize } = prizeOn(board, space, entrance, 7, seed);
      const homes = watches.map(({ round: [home] }) => home as Point);
      const furthest = Math.max(...homes.map((home) => space.distance(home, entrance[0] as Point)));
      expect(homes.some((home) => space.distance(home, entrance[0] as Point) === furthest && space.distance(home, prize) <= 3)).toBe(true);
      const taken = watches.flatMap(({ posts, round }) => [...posts.map(({ at }) => at), ...round]);
      expect(taken.some((cell) => space.sameCell(cell, prize))).toBe(false);
    }
  });

  it("is in the house that is kept, and shuts nobody in there", () => {
    const { board: ground } = housed();
    const cells = new HexSpace(ground);
    const wayIn = GUARDED_GROUND.entrance(ground, cells, 2);
    for (const seed of SEEDS) {
      const { prize } = prizeOn(ground, cells, wayIn, 1, seed);
      expect(ground.floors.some((floor) => covers(floor, prize))).toBe(true);
      const all = cells.reachable(wayIn[0] as Point, Infinity, { occupied: () => false, stopsAt: () => false }).length;
      expect(cells.reachable(wayIn[0] as Point, Infinity, { occupied: (cell) => cells.sameCell(cell, prize), stopsAt: () => false })).toHaveLength(all - 1);
    }
  });

  it("is carried out over the ground they came in on, all of it to be walked to", () => {
    const wayOut = GUARDED_GROUND.wayOut(board, space, entrance);
    expect(wayOut.some((cell) => space.sameCell(cell, entrance[0] as Point))).toBe(true);
    expect(wayOut.length).toBeGreaterThan(BAND);
    for (const { z } of wayOut) expect(z).toBeLessThan(4.5);
  });

  it("rests on what it is said to, the nearest of those to the group furthest in that one can come up to, and is taken up from beside it", () => {
    const bed = (x: number, z: number) => ({ piece: { propId: "bed", at: { x, z }, turn: 0 }, obstacle: obstacleOn({ x0: x - 1.2, z0: z - 1.6, x1: x + 1.2, z1: z + 1.6 }) });
    const walled = [{ x0: 16, z0: 14, x1: 24, z1: 15 }, { x0: 16, z0: 21, x1: 24, z1: 22 }, { x0: 16, z0: 14, x1: 17, z1: 22 }, { x0: 23, z0: 14, x1: 24, z1: 22 }].map((area) => obstacleOn(area));
    const [near, far, shutIn] = [bed(6, 14), bed(30, 32), bed(20, 18)];
    const ward = boardOf({ width: 36, depth: 36, pieces: [near, far, shutIn].map(({ piece }) => piece), obstacles: [...[near, far, shutIn].map(({ obstacle }) => obstacle), ...walled] });
    const cells = new HexSpace(ward);
    const wayIn = GUARDED_GROUND.entrance(ward, cells, BAND);
    const watches = [{ posts: [], round: [cells.cells.toSorted((one, other) => Math.hypot(one.x - 24, one.z - 29) - Math.hypot(other.x - 24, other.z - 29))[0]!] }];
    const prize = (restsOn: string, on = watches) => GUARDED_GROUND.prize({ restsOn }, { board: ward, space: cells, entrance: wayIn, watches: on }, new SeededRandom(1));
    const resting = prize("bed");
    expect(resting?.on).toEqual(far.piece);
    expect(distanceTo(far.obstacle.footprint, resting!.at)).toBeLessThan(1);
    // Nearer to the one that is walled in, it is on one that isn't.
    expect(prize("bed", [{ posts: [], round: [cells.cellAt({ x: 20, z: 24 })!] }])?.on).not.toEqual(shutIn.piece);
    // With none of those there it lies on the ground.
    expect(prize("throne")).toMatchObject({ at: expect.anything() });
    expect(prize("throne")?.on).toBeUndefined();
  });

  it("is nowhere where nobody keeps watch", () => {
    expect(GUARDED_GROUND.prize({}, { board, space, entrance, watches: [] }, new SeededRandom(1))).toBeNull();
  });
});
