import { describe, expect, it } from "vitest";
import type { Obstacle } from "../../../../src/domain/battle/board";
import type { Point } from "../../../../src/domain/battle/point";
import { HEX_SIZE, HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf } from "../../support/battleFixtures";

const OPEN_WALK = { occupied: () => false, stopsAt: () => false };
const metres = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function obstacle(x0: number, z0: number, x1: number, z1: number, more: Partial<Obstacle> = {}): Obstacle {
  return { area: { x0, z0, x1, z1 }, height: 6, cover: "heavy", blocksMovement: true, ...more };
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

  it("finds the hex a spot lies in, and nothing off the board", () => {
    const space = open();
    const middle = middleOf(space);
    expect(space.cellAt({ x: middle.x + 0.4, z: middle.z + 0.3 })).toEqual(middle);
    expect(space.cellAt({ x: -5, z: 10 })).toBeNull();
    expect(space.cellAt({ x: 10, z: 40 })).toBeNull();
  });

  it("outlines a hex by its six corners round its centre", () => {
    const space = open();
    const middle = middleOf(space);
    const corners = space.outline(middle);
    expect(corners).toHaveLength(6);
    for (const corner of corners) expect(metres(corner, middle)).toBeCloseTo(HEX_SIZE, 5);
  });

  it("closes every hex scenery stands over, and leaves no fighter standing in it", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(8, 8, 12, 12)] }));
    expect(space.canStand({ x: 10, z: 10 })).toBe(false);
    expect(space.canStand({ x: 3, z: 3 })).toBe(true);
    expect(space.canStand({ x: 50, z: 3 })).toBe(false);
    expect(space.cells.some((cell) => cell.x > 8 && cell.x < 12 && cell.z > 8 && cell.z < 12)).toBe(false);
    expect(space.cells.length).toBeLessThan(open().cells.length);
    const nearest = space.nearestOpen({ x: 10, z: 10 }) as Point;
    expect(space.canStand(nearest)).toBe(true);
    expect(metres(nearest, { x: 10, z: 10 })).toBeLessThan(3.5);
    const free = space.cellAt({ x: 3, z: 3 }) as Point;
    expect(space.nearestOpen({ x: free.x + 0.2, z: free.z })).toEqual(free);
  });

  it("finds no open hex on a board scenery covers whole", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(0, 0, 20, 20)] }));
    expect(space.cells).toHaveLength(0);
    expect(space.nearestOpen({ x: 10, z: 10 })).toBeNull();
    expect(space.route({ x: 2, z: 2 }, { x: 18, z: 18 })).toBeNull();
  });

  it("leads a way round scenery from hex to neighbouring hex, ending at the hex asked for", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(4, 9, 16, 11)] }));
    const from = space.cellAt({ x: 10, z: 6 }) as Point;
    const to = space.cellAt({ x: 10, z: 14 }) as Point;
    const route = space.route(from, to) as readonly Point[];
    expect(route.at(-1)).toEqual(to);
    expect(route.length).toBeGreaterThan(space.distance(from, to));
    let at = from;
    for (const step of route) {
      expect(space.distance(at, step)).toBe(1);
      expect(space.canStand(step)).toBe(true);
      at = step;
    }
    expect(space.route(from, from)).toEqual([from]);
  });

  it("finds no way across a wall from edge to edge", () => {
    const space = new HexSpace(boardOf({ obstacles: [obstacle(-1, 9, 21, 11)] }));
    expect(space.route({ x: 10, z: 5 }, { x: 10, z: 15 })).toBeNull();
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

  it("lets a fighter see past low or light scenery, but not through a tall wall", () => {
    const tall = new HexSpace(boardOf({ obstacles: [obstacle(9, 2, 11, 18)] }));
    expect(tall.canSee({ x: 5, z: 10 }, { x: 15, z: 10 })).toBe(false);
    expect(tall.canSee({ x: 5, z: 10 }, { x: 5, z: 15 })).toBe(true);
    const low = new HexSpace(boardOf({ obstacles: [obstacle(9, 2, 11, 18, { height: 1 })] }));
    expect(low.canSee({ x: 5, z: 10 }, { x: 15, z: 10 })).toBe(true);
    const light = new HexSpace(boardOf({ obstacles: [obstacle(9, 2, 11, 18, { cover: "light" })] }));
    expect(light.canSee({ x: 5, z: 10 }, { x: 15, z: 10 })).toBe(true);
  });
});
