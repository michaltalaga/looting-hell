import { describe, expect, it } from "vitest";
import { battlefieldOf, gridOf, hexBattlefieldOf, hexGridOf } from "../../../../src/composition/battlefieldProviders";
import type { Board } from "../../../../src/domain/battle/board";
import type { BattleFighter, BattleState } from "../../../../src/domain/battle/battleState";
import { distanceTo } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { BandOnFoot } from "../../../../src/rules/battle/freeWalk/bandOnFoot";
import { spacedOut } from "../../../../src/rules/battle/freeWalk/sharedSpots";
import { StandardTacticalRules } from "../../../../src/rules/battle/tactics/standardTacticalRules";
import { USUAL_PACE } from "../../../../src/rules/battle/tactics/paces";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { battleOf, boardOf, fighterOf, notchAtTheEdge, obstacleOn } from "../../support/battleFixtures";

const FRAME = 1 / 15;
const BAND = 14;
/** Longer than the longest way over a battlefield, at the slowest pace, with some waiting, in seconds. */
const LONG_ENOUGH = 100;
/** No two people's middles come nearer to each other than this, in metres. */
const APART = 0.59;
/** Nor anybody's and the edge of a thing than this, which is where they squeeze between two of them sideways. */
const CLEAR_OF_THINGS = 0.19;

const isUnderWay = ({ fighters }: BattleState) => fighters.some(({ route }) => route.length > 0);
const apart = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.z - other.z);

/** The kinds of ground there are: where people go anywhere, and where they go from hex to hex. */
const GROUNDS = [{ ground: "anywhere", fieldsOf: battlefieldOf, spaceOf: gridOf }, { ground: "on hexes", fieldsOf: hexBattlefieldOf, spaceOf: hexGridOf }] as const;

/** A band walking about a board, and a look at how near they come to each other and to things. */
function onFoot(board: Board, fighters: (cells: readonly Point[]) => readonly BattleFighter[], spaceOf = gridOf) {
  const space = spaceOf(board);
  const walk = new BandOnFoot(board, space, () => USUAL_PACE, new StandardTacticalRules());
  let battle = battleOf(fighters(space.cells), { board });
  const near = { people: Infinity, things: Infinity };
  const look = () => {
    battle.fighters.forEach(({ at }, index) => {
      for (const other of battle.fighters.slice(index + 1)) near.people = Math.min(near.people, apart(at, other.at));
      for (const { footing } of board.obstacles) if (footing) near.things = Math.min(near.things, distanceTo(footing, at));
    });
  };
  const send = (ids: readonly string[], to: Point) => {
    const ways = new Map(walk.waysTo(battle, ids, to).map(({ fighterId, route }) => [fighterId, route]));
    battle = { ...battle, fighters: battle.fighters.map((fighter) => ({ ...fighter, route: ways.get(fighter.id) ?? fighter.route })) };
    return ways;
  };
  const goOn = (seconds: number) => {
    for (let passed = 0; passed < seconds && isUnderWay(battle); passed += FRAME) {
      battle = walk.advance(battle, FRAME);
      look();
    }
  };
  return { space, walk, near, send, goOn, now: () => battle };
}

describe.each(GROUNDS)("a band walking about a battlefield $ground", ({ fieldsOf, spaceOf }) => {
  const { battlefield, generator } = fieldsOf(LOOTING_HELL);

  it.each(battlefield.terrains.slice(0, 8).map((terrain, seed) => [terrain.id, terrain, seed] as const))("gets everywhere it is sent, through nobody and nothing (%s)", (_id, terrain, seed) => {
    const random = new SeededRandom(seed);
    const board = generator.generate(terrain, battlefield.props, random);
    const { space, near, send, goOn, now } = onFoot(board, (cells) => spacedOut(spaceOf(board), cells, BAND).map((at, index) => fighterOf(`f${index}`, "south", { at })), spaceOf);
    for (const seconds of [3, LONG_ENOUGH, 5, LONG_ENOUGH]) {
      const some = now().fighters.map(({ id }) => id).filter(() => random.next() < 0.7);
      send(some, space.cells[Math.floor(random.next() * space.cells.length)] as Point);
      goOn(seconds);
      if (seconds < LONG_ENOUGH) continue;
      expect(isUnderWay(now())).toBe(false);
      const cells = now().fighters.map(({ at }) => space.cellAt(at));
      expect(new Set(cells.map((at) => `${at?.x},${at?.z}`)).size).toBe(BAND);
    }
    expect(near.people).toBeGreaterThan(APART);
    expect(near.things).toBeGreaterThan(CLEAR_OF_THINGS);
  });
});

describe.each(GROUNDS)("the cell that whoever is sent to a spot takes first $ground", ({ spaceOf }) => {
  it("is one of those they go to, the spot's own unless somebody else has it, however large the crowd round it", () => {
    const middle = { x: 10, z: 10 };
    const far = (cell: Point) => apart(cell, middle);
    const { walk, space, send, now } = onFoot(boardOf(), (cells) => spacedOut(spaceOf(boardOf()), cells.toSorted((a, b) => far(a) - far(b)), 30).map((at, index) => fighterOf(`f${index}`, "south", { at })), spaceOf);
    const first = now().fighters[0]?.at as Point;
    expect(walk.cellAt(now(), ["f0"], first)).toEqual(first);
    expect(walk.cellAt(now(), [], first)).toBeNull();
    const free = walk.cellAt(now(), ["f29"], first) as Point;
    const isTaken = (cell: Point) => now().fighters.some(({ id, at }) => id !== "f29" && space.crowds(at, cell));
    expect(isTaken(free)).toBe(false);
    expect(space.cells.filter((cell) => space.distance(cell, first) < space.distance(free, first)).every(isTaken)).toBe(true);
    const elsewhere = space.cells[0] as Point;
    const cell = walk.cellAt(now(), ["f3", "f4", "f5"], elsewhere) as Point;
    expect([...send(["f3", "f4", "f5"], elsewhere).values()].map((route) => route.at(-1))).toContainEqual(cell);
  });
});

describe.each(GROUNDS)("one who has just felled somebody $ground", ({ spaceOf }) => {
  it("finishes their strike where they stand, and only then sets out", () => {
    const { walk, space, now } = onFoot(boardOf(), (cells) => [fighterOf("a", "south", { at: cells[0] as Point })], spaceOf);
    const [striker] = now().fighters as [BattleFighter];
    const blow = { targetId: "x", weaponId: "blade", swungAt: 0, landsAt: 0.6, endsAt: 1, landed: true };
    const [way] = walk.waysTo(now(), ["a"], space.cells.at(-1) as Point);
    let battle: BattleState = { ...now(), fighters: [{ ...striker, activity: "striking", blow, route: way?.route ?? [] }] };
    battle = walk.advance(battle, 0.8);
    expect(battle.fighters[0]).toMatchObject({ activity: "striking", at: striker.at });
    battle = walk.advance(battle, 0.3);
    expect(battle.fighters[0]).toMatchObject({ blow: null });
    battle = walk.advance(battle, 0.3);
    expect(battle.fighters[0]?.at).not.toEqual(striker.at);
  });

  it("leaves the place they strike from to others who are sent there, as they will be gone from it", () => {
    const spot = { x: 0, z: 0 };
    const blow = { targetId: "x", weaponId: "blade", swungAt: 0, landsAt: 0.6, endsAt: 1, landed: true };
    const { walk, space, now } = onFoot(boardOf(), (cells) => [fighterOf("a", "south", { at: cells[0] as Point }), fighterOf("b", "south", { at: cells.at(-1) as Point })], spaceOf);
    const [striker, other] = now().fighters as [BattleFighter, BattleFighter];
    const elsewhere = space.cells[Math.floor(space.cells.length / 2)] as Point;
    const [way] = walk.waysTo({ ...now(), fighters: [{ ...striker, activity: "striking", blow, route: [elsewhere] }, other] }, ["b"], spot);
    expect(way?.route.at(-1)).toEqual(striker.at);
  });
});

describe.each(GROUNDS)("the cells a band takes as a fight begins $ground", ({ spaceOf }) => {
  const wall = boardOf({ obstacles: [obstacleOn({ x0: 0, z0: 9, x1: 20, z1: 9.4 })] });

  it("are the nearest free ones, one for each, and never across a wall", () => {
    const { walk, space, now } = onFoot(wall, () => [0, 1, 2, 3].map((index) => fighterOf(`f${index}`, "south", { at: { x: 9 + index * 0.65, z: 8.2 } })), spaceOf);
    const cells = walk.cellsFor(now(), now().fighters.map(({ id }) => id));
    expect(new Set([...cells.values()].map(({ x, z }) => `${x},${z}`)).size).toBe(4);
    for (const { id, at } of now().fighters) {
      const cell = cells.get(id) as Point;
      expect(space.isOpen(cell)).toBe(true);
      expect(cell.z).toBeLessThan(9);
      expect(apart(at, cell)).toBeLessThan(2.5);
    }
  });

  it("put nobody beside an enemy whom they weren't beside already", () => {
    const { walk, space, now } = onFoot(boardOf(), (cells) => {
      const guard = cells.find(({ x, z }) => apart({ x, z }, { x: 10, z: 10 }) < 1) as Point;
      return [fighterOf("x", "north", { at: guard }), ...[0, 1, 2].map((index) => fighterOf(`f${index}`, "south", { at: { x: guard.x - 1 + index, z: guard.z - 2.6 } }))];
    }, spaceOf);
    const guard = now().fighters[0]?.at as Point;
    const cells = walk.cellsFor(now(), ["f0", "f1", "f2"]);
    for (const cell of cells.values()) expect(space.distance(cell, guard)).toBeGreaterThan(1);
  });

  it("are on the grid also for whoever just walks along the board's edge, where the hexes leave notches", () => {
    const { walk, space, now } = onFoot(boardOf(), () => [fighterOf("f0", "south", { at: notchAtTheEdge(hexGridOf(boardOf())) })], spaceOf);
    const cell = walk.cellsFor(now(), ["f0"]).get("f0");
    expect(cell && space.isOpen(cell)).toBe(true);
    expect(walk.waysTo(now(), ["f0"], { x: 10, z: 10 })).toHaveLength(1);
  });
});
