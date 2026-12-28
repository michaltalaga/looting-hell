import { describe, expect, it } from "vitest";
import type { Obstacle } from "../../../../src/domain/battle/board";
import { footprintOver, liesBetween, passesWithin } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import type { Walk } from "../../../../src/domain/battle/ports/gridSpace";
import { HexGround } from "../../../../src/rules/battle/hexGround";
import { HEX_SIZE } from "../../../../src/rules/battle/hexLattice";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf, notchAtTheEdge, obstacleOn } from "../../support/battleFixtures";

/** More steps than any walk on these boards takes. */
const ANY_STEPS = 100;
const OPEN_WALK = { occupied: () => false, stopsAt: () => false };
const metres = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function obstacle(x0: number, z0: number, x1: number, z1: number, more: Partial<Obstacle> = {}): Obstacle {
  return obstacleOn({ x0, z0, x1, z1 }, more);
}

const open = () => new HexSpace(boardOf());
const middleOf = (space: HexSpace) => space.cellAt({ x: 10, z: 10 }) as Point;

describe("hexes on a board", () => {
  it("lays open hexes over the whole board, each with six neighbours one hex away", () => {
    const space = open();
    expect(space.cells.length).toBeGreaterThan(100);
    for (const cell of space.cells) {
      expect(cell.x).toBeGreaterThan(0);
      expect(cell.x).toBeLessThan(20);
      expect(cell.z).toBeGreaterThan(0);
      expect(cell.z).toBeLessThan(20);
    }
    const middle = middleOf(space);
    const neighbours = space.neighbours(middle);
    expect(neighbours).toHaveLength(6);
    for (const neighbour of neighbours) {
      expect(space.distance(middle, neighbour)).toBe(1);
      expect(metres(middle, neighbour)).toBeCloseTo(Math.sqrt(3) * HEX_SIZE, 5);
    }
  });

  it("counts the hexes between two spots, any spot standing for the hex it lies in", () => {
    const space = open();
    const middle = middleOf(space);
    const across = Math.sqrt(3) * HEX_SIZE;
    expect(space.distance(middle, { x: middle.x + 3 * across, z: middle.z })).toBe(3);
    expect(space.distance(middle, { x: middle.x + 0.2, z: middle.z - 0.2 })).toBe(0);
    expect(space.sameCell(middle, { x: middle.x + 0.3, z: middle.z })).toBe(true);
    expect(space.sameCell(middle, space.neighbours(middle)[0] as Point)).toBe(false);
  });

  it("tells the open hexes round a spot, whatever stands between", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(11, 6, 12, 14)] }));
    const near = new Set(space.within(middleOf(space), 3));
    for (const cell of space.cells) expect(near.has(cell)).toBe(space.distance(middleOf(space), cell) <= 3);
    expect([...near].some(({ x }) => x > 12)).toBe(true);
  });

  it("finds the hex a spot lies in, and nothing off the board", () => {
    const space = open();
    const middle = middleOf(space);
    expect(space.cellAt({ x: middle.x + 0.4, z: middle.z + 0.3 })).toEqual(middle);
    expect(space.cellAt({ x: -5, z: 10 })).toBeNull();
    expect(space.cellAt({ x: 10, z: 40 })).toBeNull();
  });

  it("knows the hexes round a spot in a notch at the board's edge, which lies in none itself", () => {
    const space = open();
    const notch = notchAtTheEdge(space);
    expect(space.cellAt(notch)).toBeNull();
    const round = space.neighbours(notch);
    expect(round.length).toBeGreaterThan(0);
    for (const cell of round) {
      expect(space.isOpen(cell)).toBe(true);
      expect(metres(cell, notch)).toBeLessThan(2 * HEX_SIZE + 0.1);
    }
  });

  it("tells the hexes scenery closes from the open ones, every hex of the grid being one or the other", () => {
    const whole = open();
    expect(whole.closed).toEqual([]);
    const middle = middleOf(whole);
    const walled = new HexSpace(boardOf({ obstacles: [obstacle(middle.x - 0.1, middle.z - 0.1, middle.x + 0.1, middle.z + 0.1)] }));
    expect(walled.closed).toEqual([middle]);
    expect(walled.cells).toHaveLength(whole.cells.length - 1);
    expect(walled.cells).not.toContainEqual(middle);
  });

  it("outlines a hex by its six corners round its centre", () => {
    const space = open();
    const middle = middleOf(space);
    const corners = space.outline(middle);
    expect(corners).toHaveLength(6);
    for (const corner of corners) expect(metres(corner, middle)).toBeCloseTo(HEX_SIZE, 5);
  });

  it("closes every hex scenery stands over", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(8, 8, 12, 12)] }));
    expect(space.cells.some((cell) => cell.x > 8 && cell.x < 12 && cell.z > 8 && cell.z < 12)).toBe(false);
    expect(space.cells.length).toBeLessThan(open().cells.length);
  });

  it("finds no open hex on a board scenery covers whole", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(0, 0, 20, 20)] }));
    expect(space.cells).toHaveLength(0);
    expect(space.reachable({ x: 2, z: 2 }, ANY_STEPS, OPEN_WALK)).toEqual([]);
  });

  it("leads a way round scenery from hex to neighbouring hex, ending at the hex it leads to", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(4, 9, 16, 11)] }));
    const from = space.cellAt({ x: 10, z: 6 }) as Point;
    const to = space.cellAt({ x: 10, z: 14 }) as Point;
    const { route } = space.reachable(from, ANY_STEPS, OPEN_WALK).find((walk) => space.sameCell(walk.to, to)) as Walk;
    expect(route.at(-1)).toEqual(to);
    expect(route.length).toBeGreaterThan(space.distance(from, to));
    let at = from;
    for (const step of route) {
      expect(space.distance(at, step)).toBe(1);
      expect(space.cells).toContainEqual(step);
      at = step;
    }
  });

  it("finds no way across a wall from edge to edge", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(-1, 9, 21, 11)] }));
    const reached = space.reachable({ x: 10, z: 5 }, ANY_STEPS, OPEN_WALK);
    expect(reached.length).toBeGreaterThan(0);
    expect(reached.every((walk) => walk.to.z < 9)).toBe(true);
  });

  it("reaches the hexes within a number of steps, never through a taken hex, and stops a walk where it must", () => {
    const space = open();
    const middle = middleOf(space);
    expect(space.reachable(middle, 1, OPEN_WALK)).toHaveLength(6);
    expect(space.reachable(middle, 2, OPEN_WALK)).toHaveLength(18);
    const [taken] = space.neighbours(middle) as [Point];
    const around = space.reachable(middle, 1, { occupied: (cell) => space.sameCell(cell, taken), stopsAt: () => false });
    expect(around).toHaveLength(5);
    expect(around.some((walk) => space.sameCell(walk.to, taken))).toBe(false);
    // Every hex next to the middle ends a walk, so none further is reached.
    const stopped = space.reachable(middle, 3, { occupied: () => false, stopsAt: (cell) => space.distance(cell, middle) === 1 });
    expect(stopped).toHaveLength(6);
    for (const walk of space.reachable(middle, 2, OPEN_WALK)) {
      expect(walk.route).toHaveLength(walk.steps);
      expect(walk.route.at(-1)).toEqual(walk.to);
    }
    expect(space.reachable({ x: -5, z: -5 }, 3, OPEN_WALK)).toEqual([]);
  });

  it("lets whoever stands in a closed hex out of it over any side, though something is in the way there", () => {
    const middle = middleOf(open());
    const space = new HexSpace(boardOf({ obstacles: [obstacle(middle.x - 0.4, middle.z - 0.4, middle.x + 0.4, middle.z + 0.4)] }));
    expect(space.isOpen(middle)).toBe(false);
    expect(space.reachable(middle, 1, OPEN_WALK)).toHaveLength(6);
  });

  it("finds the same walk to the nearest hex that will do as among all there are, and none where none will", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(4, 9, 16, 11)] }));
    const from = space.cellAt({ x: 10, z: 6 }) as Point;
    const limits = { occupied: space.crowding([space.neighbours(from)[0] as Point]), stopsAt: (cell: Point) => cell.x < 4 };
    for (const will of [(cell: Point) => cell.z > 12, (cell: Point) => cell.x > 15, () => true]) {
      const { to, steps, route } = space.reachable(from, ANY_STEPS, limits).find((walk) => will(walk.to)) as Walk;
      const nearest = space.nearest(from, limits, will);
      expect({ to: nearest?.to, steps: nearest?.steps, route: nearest?.route }).toEqual({ to, steps, route });
    }
    expect(space.nearest(from, limits, () => false)).toBeNull();
    expect(space.nearest({ x: -5, z: -5 }, limits, () => true)).toBeNull();
  });

  it("tells whether any of some spots lies in a hex, those on the board and those beside it", () => {
    const space = open();
    const middle = middleOf(space);
    const beside = notchAtTheEdge(space);
    const isHeld = space.crowding([{ x: middle.x + 0.2, z: middle.z - 0.2 }, beside]);
    expect(space.cells.filter(isHeld)).toEqual([middle]);
    expect(isHeld(beside)).toBe(true);
    expect(isHeld({ x: -5, z: 10 })).toBe(false);
    expect(space.cells.some(space.crowding([]))).toBe(false);
  });

  it("is the same grid whether its hexes were worked out for it or for another board of that size", () => {
    const board = boardOf({ obstacles: [obstacle(4, 9, 16, 11)] });
    const ground = new HexGround(board);
    const other = new HexSpace(boardOf({ obstacles: [obstacle(8, 2, 9, 18)] }), ground);
    const [shared, own] = [new HexSpace(board, ground), new HexSpace(board)];
    expect(shared.cells).toEqual(own.cells);
    expect(shared.cells.map((cell) => shared.neighbours(cell))).toEqual(own.cells.map((cell) => own.neighbours(cell)));
    expect(other.cells).not.toEqual(own.cells);
    expect(ground.isAsLargeAs(board)).toBe(true);
    expect(ground.isAsLargeAs({ ...board, width: board.width + 1 })).toBe(false);
  });

  it("finds the open hexes joined to others, on one side of a wall only, and over none but those let in", () => {
    const walled = new HexSpace(boardOf({ obstacles: [obstacle(0, 9, 20, 11)] }));
    const south = walled.cells.filter((cell) => cell.z < 10);
    const start = south[0] as Point;
    expect(new Set(walled.joinedTo([start], () => true))).toEqual(new Set(south));
    expect(walled.joinedTo([start], () => false)).toEqual([start]);
    expect(walled.joinedTo([{ x: 10, z: 10 }, { x: -5, z: 10 }], () => true)).toEqual([]);
  });

  it("lets a fighter see past low or light scenery, but not through a tall wall", () => {
    const tall = new HexSpace(boardOf({ obstacles: [obstacle(9, 2, 11, 18)] }));
    expect(tall.canSee({ x: 5, z: 10 }, { x: 15, z: 10 })).toBe(false);
    expect(tall.canSee({ x: 5, z: 10 }, { x: 5, z: 15 })).toBe(true);
    const low = new HexSpace(boardOf({ obstacles: [obstacle(9, 2, 11, 18, { height: 1 })] }));
    expect(low.canSee({ x: 5, z: 10 }, { x: 15, z: 10 })).toBe(true);
    const light = new HexSpace(boardOf({ obstacles: [obstacle(9, 2, 11, 18, { cover: "light" })] }));
    expect(light.canSee({ x: 5, z: 10 }, { x: 15, z: 10 })).toBe(true);
  });

  it("leaves open what scenery only stands over, or what fighters walk through, and hides whoever stands under it from nobody", () => {
    const crown = { x0: 7, z0: 7, x1: 13, z1: 13 };
    const middle = middleOf(open());
    const trunk = footprintOver({ x0: middle.x - 0.2, z0: middle.z - 0.2, x1: middle.x + 0.2, z1: middle.z + 0.2 });
    const tree = new HexSpace(boardOf({ obstacles: [obstacleOn(crown, { footing: trunk })] }));
    expect(tree.closed).toEqual([middle]);
    expect(tree.canSee({ x: 10, z: 4 }, { x: 10, z: 16 })).toBe(false);
    expect(tree.canSee({ x: 8, z: 8 }, { x: 10, z: 16 })).toBe(true);
    expect(tree.canSee({ x: 10, z: 16 }, { x: 8, z: 8 })).toBe(true);
    expect(new HexSpace(boardOf({ obstacles: [obstacleOn(crown, { footing: null })] })).closed).toEqual([]);
  });

  it("closes what lies under scenery that stands askew, not what its corners would reach unturned", () => {
    const middle = middleOf(open());
    const wall = { at: middle, width: 6, depth: 0.4, turn: 60 };
    const { closed } = new HexSpace(boardOf({ obstacles: [{ ...obstacle(0, 0, 1, 1), footprint: wall, footing: wall }] }));
    expect(closed.length).toBeGreaterThan(2);
    // Turned a sixth, a wall runs along a row of hexes that slants down to the right.
    for (const cell of closed) expect((middle.z - cell.z) / (cell.x - middle.x || 1)).toBeCloseTo(cell === middle || cell.x === middle.x ? 0 : Math.sqrt(3));
  });

  it("lets nobody step over the end or corner of something that closes neither of two hexes, however it stands", () => {
    const { x, z } = middleOf(open());
    let barred = 0;
    for (let turn = 0; turn < 180; turn += 7) {
      const wall = { at: { x: x + turn / 200, z: z - turn / 300 }, width: 3.4, depth: 0.2, turn };
      const space = new HexSpace(boardOf({ obstacles: [{ ...obstacle(0, 0, 1, 1), footprint: wall, footing: wall }] }));
      for (const cell of space.cells) {
        const next = space.neighbours(cell);
        expect(next.some((to) => liesBetween(wall, cell, to))).toBe(false);
        for (const to of open().neighbours(cell)) {
          if (!space.isOpen(to) || next.some((one) => space.sameCell(one, to))) continue;
          barred += 1;
          expect(passesWithin(wall, cell, to, 0.2)).toBe(true);
          expect(space.reachable(cell, 1, OPEN_WALK).some((walk) => space.sameCell(walk.to, to))).toBe(false);
        }
      }
    }
    expect(barred).toBeGreaterThan(0);
  });

  it("tells whether the hex under a spot is open, and that nothing off the board is", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(8, 8, 12, 12)] }));
    expect(space.isOpen({ x: 10, z: 10 })).toBe(false);
    expect(space.isOpen({ x: 3, z: 3.1 })).toBe(true);
    expect(space.isOpen({ x: -4, z: 3 })).toBe(false);
  });
});
