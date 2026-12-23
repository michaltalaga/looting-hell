import { describe, expect, it } from "vitest";
import { battlefieldProblems } from "../../../../src/application/battle/battlefieldCheck";
import type { Board } from "../../../../src/domain/battle/board";
import { footprintOf, withoutPieceAt, withPiece } from "../../../../src/domain/battle/board";
import type { Placement } from "../../../../src/domain/battle/ports/boardMaking";
import type { Area } from "../../../../src/domain/battle/point";
import { centreOf, contains } from "../../../../src/domain/battle/point";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { LayoutBoardGenerator } from "../../../../src/rules/battlefield/layoutBoardGenerator";
import { CAVE_LAYOUT, OPEN_LAYOUT, SQUARE_LAYOUT, STREET_LAYOUT } from "../../../../src/rules/battlefield/layouts";
import { across, clusters, edges, rows, scatter } from "../../../../src/rules/battlefield/placements";
import { BATTLEFIELD } from "../../../../src/themes/lootingHell/battlefield";
import { ScriptedRandom } from "../../support/fixtures";
import { boardOf, propOf, terrainOf } from "../../support/battleFixtures";

const LAYOUTS = { open: OPEN_LAYOUT, street: STREET_LAYOUT, square: SQUARE_LAYOUT, cave: CAVE_LAYOUT };
const PLACEMENTS: Record<string, Placement> = { scatter, rows, edges, clusters, across };
const generator = new LayoutBoardGenerator(LAYOUTS, PLACEMENTS);

/** What rounding may take off where two pieces only touch, in metres. */
const HAIR = 1e-6;
const overlaps = (a: Area, b: Area) => a.x0 < b.x1 - HAIR && b.x0 < a.x1 - HAIR && a.z0 < b.z1 - HAIR && b.z0 < a.z1 - HAIR;
const inside = (area: Area, board: Board) => area.x0 >= 0 && area.z0 >= 0 && area.x1 <= board.width && area.z1 <= board.depth;

/** Every piece stays on the board, off the deployment and other clear ground, and clear of every other piece. */
function expectTidy(board: Board, clear: readonly Area[] = []): void {
  for (const [index, obstacle] of board.obstacles.entries()) {
    expect(inside(obstacle.area, board)).toBe(true);
    for (const kept of [...board.deployment, ...clear]) expect(overlaps(obstacle.area, kept)).toBe(false);
    for (const other of board.obstacles.slice(index + 1)) expect(overlaps(obstacle.area, other.area)).toBe(false);
  }
}

describe("points and footprints", () => {
  it("knows what an area contains and where its centre is", () => {
    const area = { x0: 0, z0: 0, x1: 4, z1: 2 };
    expect(contains(area, { x: 4, z: 2 })).toBe(true);
    expect(contains(area, { x: 4.1, z: 1 })).toBe(false);
    expect(centreOf(area)).toEqual({ x: 2, z: 1 });
  });

  it("swaps a piece's width and depth when it is turned a quarter", () => {
    expect(footprintOf({ x: 5, z: 5 }, 4, 2, 0)).toEqual({ x0: 3, z0: 4, x1: 7, z1: 6 });
    expect(footprintOf({ x: 5, z: 5 }, 4, 2, 1)).toEqual({ x0: 4, z0: 3, x1: 6, z1: 7 });
  });
});

describe("changing a board by hand", () => {
  const house = propOf("house", { width: 4, depth: 2, height: 3 }, { cover: "heavy" });
  const rock = propOf("rock", { width: 1, depth: 1 }, { blocksMovement: false });

  it("puts a piece down wherever it is asked, turned, with its obstacle", () => {
    const board = withPiece(boardOf(), house, { x: 5, z: 5 }, 1);
    expect(board.pieces).toEqual([{ propId: "house", at: { x: 5, z: 5 }, turn: 1 }]);
    expect(board.obstacles).toEqual([{ area: { x0: 4, z0: 3, x1: 6, z1: 7 }, height: 3, cover: "heavy", blocksMovement: true }]);
  });

  it("takes away the last piece put down at a spot, with its obstacle, and leaves the rest", () => {
    const board = withPiece(withPiece(withPiece(boardOf(), house, { x: 5, z: 5 }, 0), rock, { x: 5, z: 5 }, 0), rock, { x: 15, z: 15 }, 0);
    const taken = withoutPieceAt(board, { x: 5.2, z: 5.2 });
    expect(taken.pieces.map((piece) => piece.at)).toEqual([{ x: 5, z: 5 }, { x: 15, z: 15 }]);
    expect(taken.pieces.map((piece) => piece.propId)).toEqual(["house", "rock"]);
    expect(taken.obstacles.map((obstacle) => obstacle.cover)).toEqual(["heavy", "light"]);
  });

  it("keeps the same board when nothing stands at the spot", () => {
    const board = withPiece(boardOf(), rock, { x: 5, z: 5 }, 0);
    expect(withoutPieceAt(board, { x: 10, z: 10 })).toBe(board);
  });
});

describe("layouts", () => {
  it("set the sides up facing each other across the board, south first", () => {
    for (const layout of Object.values(LAYOUTS)) {
      const [south, north] = layout.plan({ width: 30, depth: 30 }).deployment;
      expect(south!.z1).toBeLessThan(15);
      expect(north!.z0).toBeGreaterThan(15);
      expect(centreOf(south!).x).toBe(15);
    }
  });

  it("keep a street's road clear and line it with rows along its length", () => {
    const plan = STREET_LAYOUT.plan({ width: 30, depth: 30 });
    expect(plan.clear).toHaveLength(1);
    expect(plan.surfaces.map((surface) => surface.kind)).toEqual(["road"]);
    expect(plan.rowsAlong).toBe("depth");
  });

  it("set a cave's sides further from its walls than open ground's", () => {
    const cave = CAVE_LAYOUT.plan({ width: 30, depth: 30 }).deployment[0]!;
    const open = OPEN_LAYOUT.plan({ width: 30, depth: 30 }).deployment[0]!;
    expect(cave.z0).toBeGreaterThan(open.z0);
  });
});

describe("the board generator", () => {
  it("makes the same board from the same dice, and another from other dice", () => {
    const terrain = BATTLEFIELD.terrains.find((one) => one.layout === "street")!;
    const one = generator.generate(terrain, BATTLEFIELD.props, new SeededRandom(5));
    expect(generator.generate(terrain, BATTLEFIELD.props, new SeededRandom(5))).toEqual(one);
    expect(generator.generate(terrain, BATTLEFIELD.props, new SeededRandom(6)).pieces).not.toEqual(one.pieces);
  });

  it.each(BATTLEFIELD.terrains.map((terrain) => [terrain.name, terrain] as const))("lays out %s tidily, within each prop's count", (_name, terrain) => {
    for (const seed of [1, 2, 3]) {
      const board = generator.generate(terrain, BATTLEFIELD.props, new SeededRandom(seed));
      expectTidy(board, LAYOUTS[terrain.layout as keyof typeof LAYOUTS].plan(terrain.size).clear);
      expect(board.pieces).toHaveLength(board.obstacles.length);
      for (const rule of terrain.props) expect(board.pieces.filter((piece) => piece.propId === rule.prop).length).toBeLessThanOrEqual(rule.count.max);
      expect(board.pieces.length).toBeGreaterThan(0);
    }
  });

  it("gives every obstacle its prop's height, cover and whether it blocks", () => {
    const lamp = propOf("lamp", { height: 3 }, { cover: "none", blocksMovement: false });
    const board = generator.generate(terrainOf({ props: [{ prop: "lamp", count: { min: 2, max: 2 }, place: "scatter" }] }), [lamp], new SeededRandom(1));
    expect(board.obstacles).toHaveLength(2);
    expect(board.obstacles.every((obstacle) => obstacle.height === 3 && obstacle.cover === "none" && !obstacle.blocksMovement)).toBe(true);
  });

  it("refuses terrain that names a layout, prop or placement it doesn't know", () => {
    const random = new SeededRandom(1);
    expect(() => generator.generate(terrainOf({ layout: "maze" }), [], random)).toThrow();
    expect(() => generator.generate(terrainOf({ props: [{ prop: "ghost", count: { min: 1, max: 1 }, place: "scatter" }] }), [], random)).toThrow();
    expect(() => generator.generate(terrainOf({ props: [{ prop: "crate", count: { min: 1, max: 1 }, place: "spiral" }] }), [propOf("crate")], random)).toThrow();
  });

  it("drops pieces that don't fit rather than overlap", () => {
    const huge = propOf("keep", { width: 18, depth: 6 });
    const board = generator.generate(terrainOf({ props: [{ prop: "keep", count: { min: 5, max: 5 }, place: "scatter" }] }), [huge], new SeededRandom(3));
    expect(board.pieces.length).toBeLessThan(5);
    expectTidy(board);
  });
});

describe("placements", () => {
  const generate = (place: string, prop = propOf("crate"), count = 6, layout = "open", seed = 1) => generator.generate(terrainOf({ layout, props: [{ prop: prop.id, count: { min: count, max: count }, place }] }), [prop], new SeededRandom(seed));

  it("rows line two edges with pieces facing each other", () => {
    const house = propOf("house", { width: 3, depth: 2 });
    const board = generate("rows", house, 4);
    const turns = new Set(board.pieces.map((piece) => piece.turn));
    expect(turns).toEqual(new Set([0, 2]));
    const south = board.pieces.filter((piece) => piece.turn === 0);
    expect(south.every((piece) => piece.at.z < 10)).toBe(true);
  });

  it("rows along a street's length face across the road", () => {
    const house = propOf("house", { width: 3, depth: 2 });
    const board = generate("rows", house, 4, "street");
    expect(new Set(board.pieces.map((piece) => piece.turn))).toEqual(new Set([1, 3]));
    expect(board.pieces.filter((piece) => piece.turn === 1).every((piece) => piece.at.x < 10)).toBe(true);
  });

  it("edges ring the board facing inward", () => {
    const cliff = propOf("cliff", { width: 3, depth: 2 });
    const board = generate("edges", cliff, 12, "cave");
    expect(board.pieces.length).toBeGreaterThan(6);
    for (const piece of board.pieces) {
      const nearEdge = Math.min(piece.at.x, piece.at.z, 20 - piece.at.x, 20 - piece.at.z);
      expect(nearEdge).toBeLessThanOrEqual(1);
    }
  });

  it("a square is paved in the middle, and stalls may stand on it", () => {
    const board = generate("scatter", propOf("stall"), 12, "square");
    const paved = board.surfaces[0]?.area as Area;
    expect(paved.x0 + paved.x1).toBeCloseTo(board.width);
    expect(paved.z0 + paved.z1).toBeCloseTo(board.depth);
    expect(paved.x0).toBeGreaterThan(0);
    expect(board.pieces.some(({ at }) => contains(paved, at))).toBe(true);
    expectTidy(board);
  });

  it("edges place nothing where no piece fits along a side", () => {
    expect(generate("edges", propOf("wall", { width: 30 }), 4).pieces).toEqual([]);
  });

  it("clusters keep their pieces near each other", () => {
    const board = generate("clusters", propOf("barrel", { width: 0.6, depth: 0.6 }), 4);
    expect(board.pieces).toHaveLength(4);
    const xs = board.pieces.map((piece) => piece.at.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(0.6 * 2 * 2 * 2);
  });

  it("things with a front show it to the board's near side, anywhere and in groups, and others are turned any way", () => {
    const turnsOf = (place: string, hasFront: boolean) => new Set([1, 2, 3].flatMap((seed) => generate(place, { ...propOf("oven", { width: 1, depth: 1 }), hasFront }, 6, "open", seed).pieces.map((piece) => piece.turn)));
    for (const place of ["scatter", "clusters"]) {
      expect(turnsOf(place, true)).toEqual(new Set([2]));
      expect(turnsOf(place, false).size).toBeGreaterThan(2);
    }
  });

  it("across joins pieces in one line between the sides, and always leaves a way through, however many are asked for", () => {
    const river = propOf("river", { width: 4, depth: 2 });
    for (const seed of [1, 2, 3, 4]) {
      const board = generate("across", river, 3, "open", seed);
      expect(board.pieces).toHaveLength(3);
      expect(new Set(board.pieces.map((piece) => piece.at.z)).size).toBe(1);
      expectTidy(board);
      const xs = board.pieces.map((piece) => piece.at.x).toSorted((a, b) => a - b);
      const steps = xs.slice(1).map((x, index) => x - xs[index]!);
      expect(steps.some((step) => step === river.size.width)).toBe(true);
      expect(generate("across", river, 50, "open", seed).pieces).toHaveLength(4);
      expect(board.pieces.every((piece) => piece.turn % 2 === 0)).toBe(true);
      expect(new Set(generate("across", { ...river, hasFront: true }, 3, "open", seed).pieces.map((piece) => piece.turn))).toEqual(new Set([2]));
    }
  });

  it("across a street leaves the road open", () => {
    const board = generate("across", propOf("barricade", { width: 2, depth: 1 }), 50, "street");
    const [road] = STREET_LAYOUT.plan({ width: 20, depth: 20 }).clear;
    expect(board.pieces.length).toBeGreaterThan(2);
    expect(board.obstacles.some((obstacle) => overlaps(obstacle.area, road!))).toBe(false);
  });

  it("give up after enough tries on a board with no room", () => {
    const random = new ScriptedRandom([0.5]);
    const board = generator.generate(terrainOf({ props: [{ prop: "crate", count: { min: 3, max: 3 }, place: "scatter" }, { prop: "barrel", count: { min: 3, max: 3 }, place: "clusters" }] }), [propOf("crate"), propOf("barrel")], random);
    // Every spot rolled is the board's centre: the first piece takes it, nothing else fits.
    expect(board.pieces).toHaveLength(1);
  });
});

describe("the battlefield check", () => {
  it("finds nothing wrong with the game's own battlefields", () => {
    expect(battlefieldProblems(BATTLEFIELD, new Set(Object.keys(LAYOUTS)), new Set(Object.keys(PLACEMENTS)))).toEqual([]);
  });

  it("finds each broken reference and impossible count", () => {
    const content = {
      props: [propOf("crate")],
      terrains: [terrainOf({ layout: "maze", props: [{ prop: "ghost", count: { min: 1, max: 1 }, place: "spiral" }, { prop: "crate", count: { min: 3, max: 1 }, place: "scatter" }] })],
    };
    expect(battlefieldProblems(content, new Set(["open"]), new Set(["scatter"]))).toHaveLength(4);
  });
});
