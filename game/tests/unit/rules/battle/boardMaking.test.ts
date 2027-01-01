import { describe, expect, it } from "vitest";
import { battlefieldProblems } from "../../../../src/application/battle/battlefieldCheck";
import type { Board, Obstacle } from "../../../../src/domain/battle/board";
import { areNearer, cornersOf, covers, footprintOver } from "../../../../src/domain/battle/footprint";
import type { Footprint } from "../../../../src/domain/battle/footprint";
import type { PropDefinition } from "../../../../src/domain/model/battlefield";
import { levelOf } from "../../../../src/domain/battle/storeys";
import type { BoardDraft, Placement } from "../../../../src/domain/battle/ports/boardMaking";
import type { Area, Point } from "../../../../src/domain/battle/point";
import { contains } from "../../../../src/domain/battle/point";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { HexLattice } from "../../../../src/rules/battle/hexLattice";
import { HexSeating } from "../../../../src/rules/battle/hexSeating";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { LayoutBoardGenerator } from "../../../../src/rules/battlefield/layoutBoardGenerator";
import { APPROACH_LAYOUT, CAVE_LAYOUT, OPEN_LAYOUT, SQUARE_LAYOUT, STREET_LAYOUT } from "../../../../src/rules/battlefield/layouts";
import { across, clusters, edges, farSide, rows, scatter } from "../../../../src/rules/battlefield/placements";
import { waysAcross } from "../../../../src/rules/battlefield/waysAcross";
import { BATTLEFIELD } from "../../../../src/themes/lootingHell/battlefield";
import { TRIAL_TERRAINS } from "../../../../src/themes/trialBattle/trialTerrains";
import { ScriptedRandom } from "../../support/fixtures";
import { obstacleOn, propOf, terrainOf } from "../../support/battleFixtures";

const LAYOUTS = { open: OPEN_LAYOUT, street: STREET_LAYOUT, square: SQUARE_LAYOUT, cave: CAVE_LAYOUT, approach: APPROACH_LAYOUT };
const PLACEMENTS: Record<string, Placement> = { scatter, rows, edges, clusters, across, "far-side": farSide };
const makers = { layouts: LAYOUTS, placements: PLACEMENTS, seatingOf: (size: { readonly width: number; readonly depth: number }) => new HexSeating(new HexLattice(size)) };
/** What places pieces wherever they fit. */
const generator = new LayoutBoardGenerator({ ...makers, requirements: [] });
const keepsWays = waysAcross((board) => new HexSpace(board));
/** What makes the game's boards: none that can't be crossed. */
const crossable = new LayoutBoardGenerator({ ...makers, requirements: [keepsWays] });

/** What rounding may take off where two pieces only touch, in metres. */
const HAIR = 1e-6;
const overlaps = (one: Footprint, other: Footprint) => areNearer(one, other, -HAIR);
const inside = (footprint: Footprint, board: Board) => cornersOf(footprint).every(({ x, z }) => x >= -HAIR && z >= -HAIR && x <= board.width + HAIR && z <= board.depth + HAIR);

/** The floors of the board's houses that lie on the ground, one for each house. */
const groundFloors = (board: Board) => board.floors.filter(({ at }) => levelOf(at) === 0);
/** Which house something is a part of, by its place among them; -1 for what stands by itself. */
const houseIn = (board: Board) => ({ footprint }: Obstacle) => groundFloors(board).findIndex((floor) => overlaps(floor, footprint));

/** Whether something is all within another and bars no way of its own, as a small door in a gate. */
const isPartOf = (small: Obstacle, large: Obstacle) => small.footing === null && cornersOf(small.footprint).every((corner) => covers(large.footprint, corner));

/** Every piece stays on the board, off the deployment and other clear ground, and clear of every other piece: the parts of a house, all over its floor, touch each other alone, and a door is in its gate. */
function expectTidy(board: Board, clear: readonly Area[] = [], setUpOn: readonly Area[] = board.deployment): void {
  const ofHouse = houseIn(board);
  const belongTogether = (one: Obstacle, other: Obstacle) => (ofHouse(one) >= 0 && ofHouse(one) === ofHouse(other)) || isPartOf(one, other) || isPartOf(other, one);
  for (const [index, obstacle] of board.obstacles.entries()) {
    expect(inside(obstacle.footprint, board)).toBe(true);
    for (const kept of [...setUpOn, ...clear]) expect(overlaps(obstacle.footprint, footprintOver(kept))).toBe(false);
    for (const other of board.obstacles.slice(index + 1)) if (!belongTogether(obstacle, other)) expect(overlaps(obstacle.footprint, other.footprint)).toBe(false);
  }
  const houses = groundFloors(board);
  for (const [index, floor] of houses.entries()) for (const other of houses.slice(index + 1)) expect(overlaps(floor, other)).toBe(false);
}

describe("an area", () => {
  it("knows what an area contains", () => {
    const area = { x0: 0, z0: 0, x1: 4, z1: 2 };
    expect(contains(area, { x: 4, z: 2 })).toBe(true);
    expect(contains(area, { x: 4.1, z: 1 })).toBe(false);
  });
});

describe("layouts", () => {
  it("set the sides up facing each other across the board, south first", () => {
    for (const layout of Object.values(LAYOUTS)) {
      const [south, north] = layout.plan({ width: 30, depth: 30 }).deployment;
      expect(south!.z1).toBeLessThan(15);
      expect(north!.z0).toBeGreaterThan(15);
      expect((south!.x0 + south!.x1) / 2).toBe(15);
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
      // Where guards have posts of their own, nobody sets up on the far side, and what always stands there may fill it, as a gate does.
      expectTidy(board, LAYOUTS[terrain.layout as keyof typeof LAYOUTS].plan(terrain.size).clear, terrain.fixed ? board.deployment.slice(0, 1) : board.deployment);
      // Whatever stands on several feet, as a gate does, is in the way at each of them.
      const furtherFeet = board.pieces.reduce((sum, { propId }) => sum + (BATTLEFIELD.props.find(({ id }) => id === propId)?.feet?.length ?? 1) - 1, 0);
      expect(board.pieces.length + furtherFeet).toBe(board.obstacles.filter((obstacle) => houseIn(board)(obstacle) < 0).length + groundFloors(board).length);
      for (const rule of terrain.props) expect(board.pieces.filter((piece) => piece.propId === rule.prop).length).toBeLessThanOrEqual(rule.count.max);
      expect(board.pieces.length).toBeGreaterThan(0);
    }
  });

  it("gives every obstacle its prop's height and cover, and no ground of its own where it blocks nobody", () => {
    const lamp = propOf("lamp", { height: 3 }, { cover: "none", blocksMovement: false });
    const board = generator.generate(terrainOf({ props: [{ prop: "lamp", count: { min: 2, max: 2 }, place: "scatter" }] }), [lamp], new SeededRandom(1));
    expect(board.obstacles).toHaveLength(2);
    expect(board.obstacles.every((obstacle) => obstacle.height === 3 && obstacle.cover === "none" && obstacle.footing === null)).toBe(true);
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
  /** How far a spot is from the middle of the hex it is in, in metres. */
  const offMiddle = (board: Board, at: Point): number => {
    const lattice = new HexLattice(board);
    const middle = lattice.centreOf(lattice.axialAt(at));
    return Math.hypot(at.x - middle.x, at.z - middle.z);
  };
  const generate = (place: string, prop = propOf("crate"), count = 6, layout = "open", seed = 1) => generator.generate(terrainOf({ layout, props: [{ prop: prop.id, count: { min: count, max: count }, place }] }), [prop], new SeededRandom(seed));

  it("rows line two edges with pieces facing each other", () => {
    const house = propOf("house", { width: 3, depth: 2 });
    const board = generate("rows", house, 4);
    const turns = new Set(board.pieces.map((piece) => piece.turn));
    expect(turns).toEqual(new Set([0, 180]));
    const south = board.pieces.filter((piece) => piece.turn === 0);
    expect(south.every((piece) => piece.at.z < 10)).toBe(true);
  });

  it("rows along a street's length face across the road", () => {
    const house = propOf("house", { width: 3, depth: 2 });
    const board = generate("rows", house, 4, "street");
    expect(new Set(board.pieces.map((piece) => piece.turn))).toEqual(new Set([90, 270]));
    expect(board.pieces.filter((piece) => piece.turn === 90).every((piece) => piece.at.x < 10)).toBe(true);
  });

  it("edges ring the board facing inward", () => {
    const cliff = propOf("cliff", { width: 3, depth: 2 });
    const board = generate("edges", cliff, 12, "cave");
    expect(board.pieces.length).toBeGreaterThan(6);
    for (const piece of board.pieces) {
      const nearEdge = Math.min(piece.at.x, piece.at.z, 20 - piece.at.x, 20 - piece.at.z);
      expect(nearEdge).toBeLessThanOrEqual(cliff.size.depth);
    }
  });

  it("what stands at the far side faces whoever comes in, near the middle of it, two beside each other", () => {
    const gate = propOf("gate", { width: 4, depth: 1 });
    for (const seed of [1, 2, 3]) {
      const [one, other] = generate("far-side", gate, 2, "approach", seed).pieces;
      for (const piece of [one, other]) {
        expect(piece?.turn).toBe(180);
        expect(piece?.at.z).toBeGreaterThan(18);
      }
      expect(Math.abs((other?.at.x ?? 0) - (one?.at.x ?? 0))).toBeGreaterThanOrEqual(4);
      expect(Math.abs(((other?.at.x ?? 0) + (one?.at.x ?? 0)) / 2 - 10)).toBeLessThanOrEqual(1);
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

  it("what blocks fighters stands on whole hexes, moved there from the spot rolled, and what doesn't stays where it was put", () => {
    const closing = (board: Board) => new HexSpace(board).closed.length / board.pieces.length;
    const boulder = propOf("boulder", { width: 1.1, depth: 1 });
    const boards = [1, 2, 3].map((seed) => generate("scatter", boulder, 8, "open", seed));
    for (const board of boards) {
      expect(closing(board)).toBe(1);
      for (const { at } of board.pieces) expect(offMiddle(board, at)).toBeCloseTo(0);
    }
    const reeds = generate("scatter", { ...boulder, blocksMovement: false }, 8);
    expect(new HexSpace(reeds).closed).toEqual([]);
    expect(reeds.pieces.some(({ at }) => offMiddle(reeds, at) > 0.3)).toBe(true);
  });

  it("a tree is put with its trunk on a hex, wherever its crown reaches", () => {
    const tree = propOf("tree", { width: 4, depth: 4, height: 5 }, { footing: { width: 0.6, depth: 0.6, right: 0.5, front: -0.4 } });
    const board = generate("scatter", tree, 4);
    expect(board.pieces.length).toBeGreaterThan(1);
    expect(new HexSpace(board).closed).toHaveLength(board.pieces.length);
    for (const { footing } of board.obstacles) expect(offMiddle(board, footing!.at)).toBeCloseTo(0);
  });

  it("small things put in clusters share hexes, and never touch", () => {
    const board = generate("clusters", propOf("barrel", { width: 0.6, depth: 0.6 }), 8);
    expect(board.pieces).toHaveLength(8);
    expect(new HexSpace(board).closed.length).toBeLessThanOrEqual(4);
    expectTidy(board);
  });

  it("things with a front show it to the board's near side, anywhere and in groups, and others are turned any way", () => {
    const turnsOf = (place: string, hasFront: boolean) => new Set([1, 2, 3].flatMap((seed) => generate(place, { ...propOf("oven", { width: 1, depth: 1 }), hasFront }, 6, "open", seed).pieces.map((piece) => piece.turn)));
    for (const place of ["scatter", "clusters"]) {
      expect(turnsOf(place, true)).toEqual(new Set([180]));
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
      expect(board.pieces.every((piece) => piece.turn % 180 === 0)).toBe(true);
      expect(new Set(generate("across", { ...river, hasFront: true }, 3, "open", seed).pieces.map((piece) => piece.turn))).toEqual(new Set([180]));
    }
  });

  it("across begins with what a line of its pieces begins with, at the board's left side, and counts it among them", () => {
    const [river, spring] = [{ ...propOf("river", { width: 4, depth: 2 }), lineStart: "spring" }, propOf("spring", { width: 3, depth: 4 })];
    const lay = (props: readonly PropDefinition[], count: number, seed: number) => generator.generate(terrainOf({ props: [{ prop: "river", count: { min: count, max: count }, place: "across" }] }), props, new SeededRandom(seed));
    for (const seed of [1, 2, 3, 4]) {
      const board = lay([river, spring], 4, seed);
      expectTidy(board);
      expect(board.pieces.map(({ propId }) => propId)).toEqual(["spring", "river", "river", "river"]);
      expect(board.pieces[0]).toMatchObject({ at: { x: 1.5 }, turn: 180 });
      expect(new Set(board.pieces.map(({ at }) => at.z)).size).toBe(1);
      expect(board.pieces.slice(1).every(({ at }) => (at.x - 5) % 4 === 0)).toBe(true);
      // Where it has no room, the line is laid without it.
      expect(new Set(lay([river, propOf("spring", { width: 3, depth: 21 })], 4, seed).pieces.map(({ propId }) => propId))).toEqual(new Set(["river"]));
    }
  });

  it("across a street leaves the road open", () => {
    const board = generate("across", propOf("barricade", { width: 2, depth: 1 }), 50, "street");
    const [road] = STREET_LAYOUT.plan({ width: 20, depth: 20 }).clear;
    expect(board.pieces.length).toBeGreaterThan(2);
    expect(board.obstacles.some((obstacle) => overlaps(obstacle.footprint, footprintOver(road!)))).toBe(false);
  });

  it("give up after enough tries on a board with no room", () => {
    const random = new ScriptedRandom([0.5]);
    const board = generator.generate(terrainOf({ props: [{ prop: "crate", count: { min: 3, max: 3 }, place: "scatter" }, { prop: "barrel", count: { min: 3, max: 3 }, place: "clusters" }] }), [propOf("crate"), propOf("barrel")], random);
    // Every spot rolled is the board's centre: the first piece takes it, nothing else fits.
    expect(board.pieces).toHaveLength(1);
  });
});

describe("ways across a board", () => {
  const SEEDS = [1, 2, 3, 4, 5, 6];
  const ANY_STEPS = 1000;
  /** How many of the board's west, middle and east can be walked from the south side's strip to the north's without leaving them. */
  const waysOver = (board: Board): number => {
    const space = new HexSpace(board);
    const [south, north] = board.deployment as [Area, Area];
    return [0, 1, 2].filter((lane) => {
      const outside = ({ x }: { readonly x: number }) => x < (board.width * lane) / 3 || x > (board.width * (lane + 1)) / 3;
      const starts = space.cells.filter((cell) => !outside(cell) && cell.z <= south.z1);
      return starts.some((start) => space.reachable(start, ANY_STEPS, { occupied: outside, stopsAt: () => false }).some(({ to }) => to.z >= north.z0));
    }).length;
  };
  /** How many cells no one can walk to from the first of them. */
  const cutOff = (board: Board): number => {
    const space = new HexSpace(board);
    return space.cells.length - 1 - space.reachable(space.cells[0]!, ANY_STEPS, { occupied: () => false, stopsAt: () => false }).length;
  };
  const crowded = terrainOf({ props: [{ prop: "river", count: { min: 50, max: 50 }, place: "across" }, { prop: "boulder", count: { min: 30, max: 30 }, place: "scatter" }] });
  const river = propOf("river", { width: 4, depth: 2 });
  const boulder = propOf("boulder", { width: 2.5, depth: 2.5 });

  it.each([...BATTLEFIELD.terrains, ...TRIAL_TERRAINS].map((terrain) => [terrain.name, terrain] as const))("%s can be crossed in the west, the middle and the east, and nobody on it is walled in", (_name, terrain) => {
    for (const seed of SEEDS) {
      const board = crossable.generate(terrain, BATTLEFIELD.props, new SeededRandom(seed));
      expect(waysOver(board), `seed ${seed}`).toBe(3);
      expect(cutOff(board), `seed ${seed}`).toBe(0);
    }
  });

  it("stay open however much a terrain asks for, where pieces put wherever they fit would close them", () => {
    const boards = (from: LayoutBoardGenerator) => SEEDS.map((seed) => from.generate(crowded, [river, boulder], new SeededRandom(seed)));
    expect(boards(generator).some((board) => waysOver(board) === 0)).toBe(true);
    for (const board of boards(crossable)) {
      expect(waysOver(board)).toBe(3);
      expect(cutOff(board)).toBe(0);
      expect(board.pieces.length).toBeGreaterThan(5);
    }
  });

  describe("are asked about before each piece", () => {
    const obstacle = (x0: number, z0: number, x1: number, z1: number, blocksMovement = true): Obstacle => obstacleOn({ x0, z0, x1, z1 }, blocksMovement ? {} : { footing: null });
    const draft = (...obstacles: Obstacle[]): BoardDraft => ({ width: 20, depth: 20, plan: OPEN_LAYOUT.plan({ width: 20, depth: 20 }), obstacles });

    it("one that closes a lane is refused, though others stay open, and one that leaves a gap in it isn't", () => {
      expect(keepsWays(draft(), [obstacle(0, 9, 8, 11)])).toBe(false);
      expect(keepsWays(draft(), [obstacle(0, 9, 3, 11)])).toBe(true);
    });

    it("one that closes the last gap between others is refused", () => {
      const wall = [obstacle(0, 9, 3, 11)];
      expect(keepsWays(draft(...wall), [obstacle(3, 9, 7, 11)])).toBe(false);
    });

    it("one that walls in a corner is refused", () => {
      expect(keepsWays(draft(obstacle(0, 13, 4, 14)), [obstacle(3, 14, 4, 20)])).toBe(false);
    });

    it("one that can be walked over never is", () => {
      expect(keepsWays(draft(), [obstacle(0, 9, 20, 11, false)])).toBe(true);
    });
  });
});

describe("the battlefield check", () => {
  it("finds nothing wrong with the game's own battlefields", () => {
    expect(battlefieldProblems(BATTLEFIELD, new Set(Object.keys(LAYOUTS)), new Set(Object.keys(PLACEMENTS)))).toEqual([]);
  });

  it("finds what is broken of what is fixed: things that always stand there, props of patches, and no way to set the guards out", () => {
    const fixed = { waysLead: 20, landmarks: [{ prop: "ghost", at: { x: 5, z: 5 }, turn: 0 }], patches: [{ name: "left", area: { x0: 0, z0: 5, x1: 5, z1: 10 }, props: [{ prop: "ghost", count: { min: 1, max: 1 }, place: "spiral" }] }], watches: [] };
    expect(battlefieldProblems({ props: [], terrains: [terrainOf({ fixed })] }, new Set(["open"]), new Set(["scatter"]))).toHaveLength(4);
  });

  it("finds each broken reference and impossible count", () => {
    const content = {
      props: [propOf("crate"), { ...propOf("wall"), lineStart: "ghost" }, { ...propOf("fence"), lineStart: null }, { ...propOf("house"), house: { top: "ghost", door: "crate", walls: [] } }],
      terrains: [terrainOf({ layout: "maze", props: [{ prop: "ghost", count: { min: 1, max: 1 }, place: "spiral" }, { prop: "crate", count: { min: 3, max: 1 }, place: "scatter" }] })],
    };
    expect(battlefieldProblems(content, new Set(["open"]), new Set(["scatter"]))).toHaveLength(6);
  });
});
