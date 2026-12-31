import { describe, expect, it } from "vitest";
import { floorsOf, obstaclesOf, stairsOf } from "../../../../../src/domain/battle/board";
import { doorsOf } from "../../../../../src/domain/battle/doors";
import type { Footprint } from "../../../../../src/domain/battle/footprint";
import { distanceTo, spotOf } from "../../../../../src/domain/battle/footprint";
import { isInPassage } from "../../../../../src/domain/battle/passages";
import type { Point } from "../../../../../src/domain/battle/point";
import { endsOf } from "../../../../../src/domain/battle/storeys";
import { heightOf, METRES_A_STEP, metresBetween } from "../../../../../src/domain/battle/point";
import type { Walk, WalkLimits } from "../../../../../src/domain/battle/ports/gridSpace";
import type { PropDefinition } from "../../../../../src/domain/model/battlefield";
import { FreeSpace } from "../../../../../src/rules/battle/free/freeSpace";
import { boardOf, obstacleOn } from "../../../support/battleFixtures";
import { HOUSE, TALL_HOUSE } from "../../../support/houses";

const ANYWHERE: WalkLimits = { occupied: () => false, stopsAt: () => false };
const ANY_STEPS = 100;
/** What a fighter's middle keeps off whatever it goes past, in metres, or a hair less. */
const ROOM = 0.3;

const open = () => new FreeSpace(boardOf());
const walkTo = (space: FreeSpace, from: Point, to: Point, limits = ANYWHERE): Walk | null => space.nearest(from, limits, (cell) => space.sameCell(cell, to));
const lengthOf = (from: Point, { route }: Walk) => route.reduce((sum, spot, index) => sum + metresBetween(route[index - 1] ?? from, spot), 0);

/** A house turned this way in the middle of a board. */
function housed(prop: PropDefinition, turn: number) {
  const middle = { x: 15, z: 15 };
  const place = { at: middle, turn };
  const board = boardOf({ width: 30, depth: 30, pieces: [{ propId: prop.id, ...place }], obstacles: obstaclesOf(prop, middle, turn, 0), floors: floorsOf(prop.house!, place), stairs: stairsOf(prop.house!, place) });
  return { board, middle, space: new FreeSpace(board) };
}

describe("ground on which fighters go anywhere", () => {
  it("lets them go straight in any direction, a step being as long as from hex to hex", () => {
    const space = open();
    const from = { x: 4, z: 4 };
    for (const to of [{ x: 16, z: 4.2 }, { x: 13.1, z: 9.7 }, { x: 5.2, z: 15 }]) {
      const walk = walkTo(space, from, to) as Walk;
      expect(space.sameCell(walk.to, to)).toBe(true);
      expect(lengthOf(from, walk)).toBeCloseTo(metresBetween(from, walk.to), 1);
      // What it costs is counted from cell to cell, which is hardly any longer.
      expect(walk.steps * METRES_A_STEP).toBeGreaterThan(metresBetween(from, walk.to) - 0.4);
      expect(walk.steps * METRES_A_STEP).toBeLessThan(metresBetween(from, walk.to) * 1.06 + 0.4);
    }
  });

  it("reaches as far as the steps go, all round alike, and nothing too near to be worth it", () => {
    const space = open();
    const from = { x: 10, z: 10 };
    const walks = space.reachable(from, 4, ANYWHERE);
    for (const { to, steps } of walks) {
      expect(steps).toBeLessThanOrEqual(4);
      expect(metresBetween(from, to)).toBeLessThanOrEqual(4 * METRES_A_STEP + 0.3);
    }
    for (const turn of [0, 25, 90, 200, 310]) {
      const rim = spotOf({ at: from, turn }, 0, 3.7 * METRES_A_STEP);
      expect(walks.some(({ to }) => space.sameCell(to, rim))).toBe(true);
    }
    expect(space.reachable(from, 0.3, ANYWHERE)).toEqual([]);
  });

  it("finds the same walk when told where to look, and none where all there is taken or nothing there will do", () => {
    const { space, middle } = housed(HOUSE, 25);
    const from = { x: 3, z: 14 };
    const lie = { at: { x: middle.x + 8, z: middle.z + 3 }, steps: 1.5 };
    const near = new Set(space.within(lie.at, lie.steps).map((cell) => space.cellAt(cell)));
    const will = (cell: Point) => near.has(space.cellAt(cell));
    const walk = space.nearest(from, ANYWHERE, will) as Walk;
    const told = space.nearest(from, ANYWHERE, will, lie) as Walk;
    expect(told.steps).toBeCloseTo(walk.steps, 5);
    expect(metresBetween(told.to, walk.to)).toBeLessThan(0.5);
    let asked = 0;
    const counting = (answer: boolean) => () => {
      asked += 1;
      return answer;
    };
    expect(space.nearest(from, { ...ANYWHERE, occupied: will }, will, lie)).toBeNull();
    expect(space.nearest(from, ANYWHERE, counting(false), lie)).toBeNull();
    expect(asked).toBeLessThanOrEqual(near.size);
  });

  it("tells the open ground round a spot, whatever stands between", () => {
    const space = new FreeSpace(boardOf({ obstacles: [obstacleOn({ x0: 11, z0: 6, x1: 12, z1: 14 })] }));
    const from = { x: 10, z: 10 };
    const near = new Set(space.within(from, 3));
    for (const cell of space.cells) expect(near.has(cell)).toBe(space.distance(from, cell) <= 3);
    expect([...near].some(({ x }) => x > 12)).toBe(true);
  });

  it("goes round what stands there however it is turned, never nearer to it than a fighter has room", () => {
    const ground: Footprint = { at: { x: 10, z: 10 }, width: 8, depth: 0.6, turn: 32 };
    const space = new FreeSpace(boardOf({ obstacles: [{ ...obstacleOn({ x0: 0, z0: 0, x1: 1, z1: 1 }), footprint: ground, footing: ground }] }));
    const from = spotOf(ground, 0, -2);
    const walk = walkTo(space, from, spotOf(ground, 0, 2)) as Walk;
    expect(lengthOf(from, walk)).toBeGreaterThan(8);
    for (const spot of walk.route) expect(distanceTo(ground, spot)).toBeGreaterThan(ROOM);
    let at = from;
    for (const spot of walk.route) {
      expect(metresBetween(at, spot)).toBeLessThan(0.31);
      at = spot;
    }
  });

  it("closes a gap too narrow for anybody, and a corner nobody gets to", () => {
    const walled = [{ x0: 5, z0: 5, x1: 7, z1: 5.2 }, { x0: 5, z0: 6.8, x1: 7, z1: 7 }, { x0: 5, z0: 5, x1: 5.2, z1: 7 }, { x0: 6.8, z0: 5, x1: 7, z1: 7 }];
    const space = new FreeSpace(boardOf({ obstacles: walled.map((area) => obstacleOn(area)) }));
    expect(space.isOpen({ x: 6, z: 6 })).toBe(false);
    expect(space.isOpen({ x: 6, z: 4 })).toBe(true);
    expect(space.closed.some((cell) => metresBetween(cell, { x: 6, z: 6 }) < 0.3)).toBe(true);
    expect(space.joinedTo([{ x: 1, z: 1 }], () => true)).toHaveLength(space.cells.length);
  });

  it("keeps people an arm's length from each other, and lets them strike whoever is a step away", () => {
    const space = open();
    const one = { x: 10, z: 10 };
    expect(space.crowds(one, { x: 10.7, z: 10 })).toBe(true);
    expect(space.crowds(one, { x: 11.1, z: 10 })).toBe(false);
    expect(space.touches(one, { x: 11.1, z: 10.3 })).toBe(true);
    expect(space.touches(one, { x: 12, z: 10 })).toBe(false);
    expect(space.distance(one, { x: 10, z: 10.2 })).toBe(0);
  });

  it("tells of many people and of many things at once what it tells of each", () => {
    const space = open();
    const spots = [{ x: 6, z: 6 }, { x: 6.7, z: 6.2 }, { x: 14, z: 9 }];
    expect(space.cells.filter(space.crowding(spots))).toEqual(space.cells.filter((cell) => spots.some((spot) => space.crowds(spot, cell))));
    const inThings = space.cells.filter(space.lyingAt(spots));
    expect(inThings).toEqual(space.cells.filter((cell) => spots.some((spot) => space.treadsOn(cell, spot))));
    // Whoever keeps clear of a thing needs less room for it than for somebody who stands there.
    expect(inThings.length).toBeGreaterThan(0);
    expect(inThings.length).toBeLessThan(space.cells.filter(space.crowding(spots)).length);
  });

  it("holds up whoever comes up to an enemy, but nobody who stood by them as they set out", () => {
    const space = open();
    const enemy = { x: 10, z: 10 };
    expect(space.holdsUp(enemy, { x: 5, z: 10 }, { x: 8.9, z: 10 })).toBe(true);
    expect(space.holdsUp(enemy, { x: 5, z: 10 }, { x: 7, z: 10 })).toBe(false);
    expect(space.holdsUp(enemy, { x: 8.8, z: 10 }, { x: 8.9, z: 10.4 })).toBe(false);
  });

  it("never cuts a corner past somebody it has to go round, or stops by", () => {
    const space = open();
    const [from, to, other] = [{ x: 5, z: 10 }, { x: 15, z: 10 }, { x: 10, z: 10.1 }];
    const round = walkTo(space, from, to, { occupied: (cell) => space.crowds(cell, other), stopsAt: () => false }) as Walk;
    for (const spot of round.route) expect(metresBetween(spot, other)).toBeGreaterThanOrEqual(0.99);
    const stops = space.reachable(from, ANY_STEPS, { occupied: (cell) => space.crowds(cell, other), stopsAt: (cell) => space.touches(cell, other) });
    // Hardly has somebody come up to them than they stop, within the length of a cell's corner.
    for (const { route } of stops) expect(route.slice(0, -3).some((spot) => space.touches(spot, other))).toBe(false);
  });
});

describe("houses on such ground", () => {
  it.each([0, 27, 45, 71, 90, 143])("are gone into by their doors alone, turned by %i degrees", (turn) => {
    const { board, middle, space } = housed(HOUSE, turn);
    const from = { x: 3, z: 3 };
    const { route } = walkTo(space, from, middle) as Walk;
    const doors = doorsOf(board);
    expect(doors.some(({ ground }) => route.some((spot) => distanceTo(ground, spot) === 0))).toBe(true);
    const walls = board.obstacles.flatMap(({ footing, wall }) => (footing && wall ? [footing] : []));
    for (const spot of route) for (const wall of walls) expect(distanceTo(wall, spot)).toBeGreaterThan(ROOM);
    const shut = space.joinedTo([from], (cell) => !doors.some(({ ground }) => distanceTo(ground, cell) === 0));
    expect(shut.some((cell) => space.sameCell(cell, middle))).toBe(false);
  });

  it.each([0, 13, 25, 71, 160])("let whoever stops anywhere in a doorway go on from there, turned by %i degrees", (turn) => {
    const { board, space } = housed(HOUSE, turn);
    for (const { ground } of doorsOf(board)) {
      for (const beyond of [-0.8, -0.6, -0.5, -0.4, -0.2, 0, 0.2, 0.4, 0.5, 0.6, 0.8]) {
        for (const aside of [-0.08, 0, 0.08]) expect(space.reachable(spotOf(ground, aside, beyond), 2, ANYWHERE).length).toBeGreaterThan(0);
      }
    }
  });

  it.each([0, 40, 111])("have stairs one goes up and down along their middle, turned by %i degrees", (turn) => {
    const { board, space } = housed(TALL_HOUSE, turn);
    const from = { x: 3, z: 3 };
    for (const floor of board.floors.filter(({ at }) => heightOf(at) !== 0)) {
      const walk = space.nearest(from, ANYWHERE, (cell) => heightOf(cell) === heightOf(floor.at)) as Walk;
      expect(heightOf(walk.to)).toBe(heightOf(floor.at));
      const onStairs = walk.route.filter((spot) => board.stairs.some((stairs) => distanceTo(stairs, spot) === 0 && heightOf(spot) !== 0));
      expect(onStairs.length).toBeGreaterThan(3);
      expect(onStairs.every((spot) => space.isAtStairs(spot))).toBe(true);
    }
    expect(space.joinedTo([from], () => true)).toHaveLength(space.cells.length);
  });

  it("leave whoever goes up or down them, or through a door, room enough as long as nobody stands in a passage", () => {
    const { board, space } = housed(TALL_HOUSE, 25);
    const isInTheWay = (cell: Point) => isInPassage(board, space, cell);
    const waiting = space.cells.filter((cell) => !isInTheWay(cell));
    const isTaken = space.crowding(waiting);
    // With people everywhere else, one still gets from end to end of each.
    const passages = space.cells.filter((cell) => !isTaken(cell));
    for (const stairs of board.stairs) {
      const { foot, head } = endsOf(stairs);
      const through = space.joinedTo(passages.filter((cell) => metresBetween(cell, foot) < 0.3), (cell) => !isTaken(cell));
      expect(through.some((cell) => metresBetween(cell, head) < 0.3)).toBe(true);
    }
    for (const { ground } of doorsOf(board)) {
      const through = space.joinedTo(passages.filter((cell) => metresBetween(cell, spotOf(ground, 0, 0.4)) < 0.3), (cell) => !isTaken(cell));
      expect(through.some((cell) => metresBetween(cell, spotOf(ground, 0, -0.4)) < 0.3)).toBe(true);
    }
  });

  it("let people on stairs come to blows, though one stands higher, but nobody through a ceiling or a wall", () => {
    const { board, middle, space } = housed(TALL_HOUSE, 0);
    const [stairs] = board.stairs as [Footprint];
    const onThem = space.cells.filter((cell) => distanceTo(stairs, cell) === 0 && heightOf(cell) > 0.1 && heightOf(cell) < 2.3);
    for (const one of onThem) {
      const above = onThem.find((other) => heightOf(other) > heightOf(one) && !space.crowds(one, other));
      if (above) expect(space.touches(one, above)).toBe(true);
    }
    expect(space.touches(middle, { ...middle, y: 2.4 })).toBe(false);
    const [wall] = board.obstacles.filter(({ wall: part }) => part?.kind === "wall").map(({ footprint }) => footprint) as [Footprint];
    expect(space.touches(spotOf(wall, 0, 0.5), spotOf(wall, 0, -0.5))).toBe(false);
  });
});
