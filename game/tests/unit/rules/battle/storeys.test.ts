import { describe, expect, it } from "vitest";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { facingTo } from "../../../../src/domain/battle/battleState";
import { doorsOf } from "../../../../src/domain/battle/doors";
import { covers } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import { heightOf, metresBetween } from "../../../../src/domain/battle/point";
import { pickFrom } from "../../../../src/domain/ports/randomSource";
import type { Level } from "../../../../src/domain/battle/storeys";
import { endsOf, flightAt, floorUnder, heightBelow, heightOn, isOnFloor, levelOf, riseAt, STOREY } from "../../../../src/domain/battle/storeys";
import { enemiesWithinReach, walksOf } from "../../../../src/domain/battle/walks";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { BandOnFoot } from "../../../../src/rules/battle/freeWalk/bandOnFoot";
import { OpenGround } from "../../../../src/rules/battle/freeWalk/openGround";
import { Walkers } from "../../../../src/rules/battle/freeWalk/walkers";
import { StandardTacticalRules } from "../../../../src/rules/battle/tactics/standardTacticalRules";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { GUARDED_GROUND } from "../../../../src/rules/battle/tactics/guardedGround";
import { USUAL_PACE } from "../../../../src/rules/battle/tactics/paces";
import { stepByStep } from "../../../../src/rules/battle/tactics/stepByStepPlayback";
import { battleOf, fighterOf, tacticalContext, tacticalOf, weaponOf } from "../../support/battleFixtures";
import { housed, TALL_HOUSE } from "../../support/houses";

const ANYWHERE = { occupied: () => false, stopsAt: () => false };
const FRAME = 1 / 15;
const LONG_ENOUGH = 60;
const CELLAR: Level = -1;
const UPPER: Level = 1;

const { board, at } = housed({}, TALL_HOUSE);
const space = new HexSpace(board);
const [up, outOfCellar] = board.stairs as [typeof board.stairs[number], typeof board.stairs[number]];
/** The stairs up: the cell before them, the two on them, and the one they come out on. */
const [FOOT, LOW, HIGH, HEAD] = [at(1.5, 2), space.cellAt(at(0.5, 2)) as Point, space.cellAt(at(-0.5, 2)) as Point, at(-1.5, 2, UPPER)];
/** Right at a window of the upper floor, and further inside; and the ground below that window. */
const [AT_WINDOW, INSIDE, OUTSIDE] = [at(2.5, 0, UPPER), at(0.5, 0, UPPER), at(6.5, 0)];
const wayTo = (from: Point, to: Point) => space.reachable(from, Infinity, ANYWHERE).find((walk) => space.sameCell(walk.to, to));

describe("the storeys of a house on hexes", () => {
  it("have hexes of their own, one over the other, but where the stairs are", () => {
    const onLevel = (level: Level) => space.cells.filter((cell) => heightOf(cell) === level * STOREY && covers({ ...up, at: at(0, 0), width: 7, depth: 7 }, cell));
    const isIn = (cell: Point) => covers(board.floors[0]!, cell);
    expect([CELLAR, UPPER].map((level) => onLevel(level).filter(isIn).length)).toEqual([26, 26]);
    expect(onLevel(0).filter(isIn)).toHaveLength(24);
    expect(space.sameCell(at(0.5, 0), at(0.5, 0, UPPER))).toBe(false);
    expect(space.cellAt(at(6.5, 0, UPPER))).toBe(null);
  });

  it("show as closed what stands on a floor, and the walls on the ground alone, as upstairs half of their hexes would hang beside the house", () => {
    expect(space.closed.length).toBeGreaterThan(0);
    expect(space.closed.filter((cell) => heightOf(cell) !== 0)).toEqual([]);
    expect(space.isOpen(at(3, 1.5, UPPER))).toBe(false);
    const chest = { ...board.obstacles[0]!, wall: undefined, footing: { at: INSIDE, turn: 0, width: 0.5, depth: 0.5 }, footprint: { at: INSIDE, turn: 0, width: 0.5, depth: 0.5 } };
    expect(new HexSpace({ ...board, obstacles: [...board.obstacles, chest] }).closed.filter((cell) => heightOf(cell) !== 0)).toEqual([space.cellAt(INSIDE)]);
  });

  it("are joined by stairs alone, whose steps are cells too, each higher than the last", () => {
    expect([LOW, HIGH].map(heightOf)).toEqual([STOREY / 4, (3 * STOREY) / 4].map((height) => expect.closeTo(height)));
    expect(space.neighbours(LOW).map(heightOf).toSorted((one, other) => one - other)).toEqual([0, heightOf(HIGH)]);
    // The same hex means the stairs from the floor below them and from the one above.
    expect(space.sameCell(at(0.5, 2), at(0.5, 2, UPPER))).toBe(true);
    for (const cell of space.cells) for (const next of space.neighbours(cell)) if (levelOf(cell) !== levelOf(next)) expect(Math.abs(heightOf(cell) - heightOf(next))).toBeLessThan(STOREY);
  });

  it("are walked to up the stairs, over their foot and their head, and are as far as that takes", () => {
    const walk = wayTo(FOOT, HEAD);
    expect(walk?.steps).toBe(3);
    expect(walk?.route.map(heightOf)).toEqual([0, heightOf(LOW), heightOf(HIGH), STOREY, STOREY].map((height) => expect.closeTo(height)));
    expect(wayTo(at(6.5, 0), at(0.5, 0, CELLAR))).toBeDefined();
    expect(space.reachable(at(6.5, 0), Infinity, ANYWHERE)).toHaveLength(space.cells.length - 1);
  });

  it("are far apart though they lie over each other", () => {
    expect(space.distance(at(0.5, 0), at(0.5, 0, UPPER))).toBe(2);
    expect(space.touches(at(0.5, 0), at(0.5, 0, UPPER))).toBe(false);
    expect(space.touches(FOOT, LOW) && space.touches(LOW, HIGH) && space.touches(HIGH, HEAD)).toBe(true);
    expect(space.touches(FOOT, HEAD)).toBe(false);
  });

  it("hide what is on another, but for what is seen up or down the stairs", () => {
    expect(space.canSee(INSIDE, at(0.5, 0))).toBe(false);
    expect(space.canSee(at(0.5, 0, CELLAR), at(0.5, 0))).toBe(false);
    expect(space.canSee(HEAD, FOOT)).toBe(true);
    expect(space.canSee(FOOT, HEAD)).toBe(true);
    expect(space.canSee(INSIDE, AT_WINDOW)).toBe(true);
  });

  it("let one see out and down from an upper window, but only from right at it, and never be seen from the ground", () => {
    expect(space.canSee(AT_WINDOW, OUTSIDE)).toBe(true);
    expect(space.canSee(INSIDE, OUTSIDE)).toBe(false);
    expect(space.canSee(OUTSIDE, AT_WINDOW)).toBe(false);
    expect(space.canSee(at(3.5, 0), AT_WINDOW)).toBe(false);
    // Nor through the walls beside the window, nor into the storey below.
    expect(space.canSee(AT_WINDOW, at(0.5, 5))).toBe(false);
    expect(space.canSee(at(0, 1, UPPER), at(0, 5))).toBe(false);
  });
});

describe("a fight in a house with storeys", () => {
  const context = tacticalContext(new SeededRandom(1), board);
  const fight = (...fighters: readonly BattleFighter[]) => tacticalOf(fighters, { battle: battleOf(fighters, { board }), arms: { ours: [weaponOf("Halberd", { reach: 2, damage: [1, 2] })] } });
  const ours = (where: Point) => fighterOf("ours", "south", { at: where });
  const theirs = (where: Point) => fighterOf("theirs", "north", { at: where });

  it("lets one alone hold the stairs", () => {
    const holding = fight(ours(FOOT), theirs(LOW));
    const reach = walksOf(holding.battle, ours(at(2.5, 2)), 20, context).map(({ to }) => to);
    expect(reach.some((cell) => heightOf(cell) > 0)).toBe(false);
    expect(enemiesWithinReach(holding, ours(FOOT), context).map(({ id }) => id)).toEqual(["theirs"]);
  });

  it("lets nobody strike through a floor", () => {
    expect(enemiesWithinReach(fight(ours(at(0.5, 0)), theirs(INSIDE)), ours(at(0.5, 0)), context)).toEqual([]);
  });

  it("takes them up the stairs step by step, never through the air", () => {
    const playback = stepByStep(() => USUAL_PACE);
    const route = wayTo(FOOT, HEAD)?.route ?? [];
    let battle = battleOf([{ ...ours(FOOT), route }], { board });
    const seen: Point[] = [];
    for (let passed = 0; passed < LONG_ENOUGH && playback.busy(battle); passed += FRAME) {
      battle = playback.advance(battle, FRAME);
      seen.push(battle.fighters[0]!.at);
    }
    expect(space.sameCell(seen.at(-1) as Point, HEAD)).toBe(true);
    for (const spot of seen) expect(heightOf(spot)).toBeCloseTo(heightOn(up, spot), 6);
  });
});

describe("a band walking about a house with storeys", () => {
  const walk = new BandOnFoot(board, space, () => USUAL_PACE, new StandardTacticalRules());
  const everybody = (count: number, from: (index: number) => Point) => Array.from({ length: count }, (_, index) => fighterOf(`f${index}`, "south", { at: from(index) }));

  /** Sends these where they are to go, and looks at every moment of it. */
  function sent(fighters: readonly BattleFighter[], ...orders: readonly { readonly ids: readonly string[]; readonly to: Point }[]) {
    let battle = battleOf(fighters, { board });
    for (const { ids, to } of orders) {
      const ways = new Map(walk.waysTo(battle, ids, to).map(({ fighterId, route }) => [fighterId, route]));
      battle = { ...battle, fighters: battle.fighters.map((fighter) => ({ ...fighter, route: ways.get(fighter.id) ?? fighter.route })) };
    }
    let nearest = Infinity;
    for (let passed = 0; passed < LONG_ENOUGH && battle.fighters.some(({ route }) => route.length > 0); passed += FRAME) {
      battle = walk.advance(battle, FRAME);
      battle.fighters.forEach(({ at: here }, index) => {
        if (floorUnder(here) === null) expect(Math.min(...board.stairs.filter((stairs) => covers(stairs, here)).map((stairs) => Math.abs(heightOn(stairs, here) - heightOf(here))))).toBeLessThan(0.02);
        for (const other of battle.fighters.slice(index + 1)) nearest = Math.min(nearest, metresBetween(here, other.at));
      });
    }
    return { fighters: battle.fighters, nearest };
  }

  it("goes up the stairs one after another, each to a hex of their own there", () => {
    const band = everybody(8, (index) => at(4.5 + (index % 4), index < 4 ? 0 : -2));
    const { fighters, nearest } = sent(band, { ids: band.map(({ id }) => id), to: INSIDE });
    expect(fighters.every(({ route, at: here }) => route.length === 0 && heightOf(here) === STOREY)).toBe(true);
    expect(nearest).toBeGreaterThan(0.55);
  });

  it("gets by where some go up as others come down", () => {
    const band = [...everybody(3, (index) => at(index - 0.5, 0)), ...everybody(3, (index) => at(index - 0.5, 0, UPPER)).map((fighter) => ({ ...fighter, id: `up-${fighter.id}` }))];
    const { fighters, nearest } = sent(band, { ids: ["f0", "f1", "f2"], to: INSIDE }, { ids: ["up-f0", "up-f1", "up-f2"], to: at(2.5, 0) });
    expect(fighters.every(({ route }) => route.length === 0)).toBe(true);
    // Each gets where they were sent, not where whoever they met was.
    expect(fighters.map(({ at: here }) => heightOf(here))).toEqual([STOREY, STOREY, STOREY, 0, 0, 0]);
    expect(nearest).toBeGreaterThan(0.55);
  });

  it.each([1, 2, 3, 7, 17, 25, 31, 36, 153, 249])("gets everybody to the floor they are sent to, whoever goes the other way (%i)", (seed) => {
    const random = new SeededRandom(seed);
    const inside = space.cells.filter((cell) => board.floors.some((floor) => isOnFloor(floor, cell)) && ![cell, ...space.neighbours(cell)].some((one) => floorUnder(one) === null));
    let band = everybody(8, (index) => inside[(index * 11 + seed) % inside.length] as Point);
    for (let round = 0; round < 3; round += 1) {
      const orders = [["f0", "f1", "f2"], ["f3", "f4"], ["f5"], ["f6"]].map((ids) => ({ ids, to: pickFrom(random, inside) }));
      const { fighters } = sent(band, ...orders);
      for (const { ids, to } of orders) for (const id of ids) expect(fighters.find((one) => one.id === id)).toMatchObject({ route: [], at: to.y === undefined ? {} : { y: to.y } });
      band = [...fighters];
    }
  });

  it("leaves whoever brushes out of a crowd on their own way, though another who comes up the stairs can't get past them", () => {
    const spot = (x: number, z: number): Point => ({ x: HEAD.x + x, z: HEAD.z + z, y: STOREY });
    const bound = (id: string, from: Point, ...route: readonly Point[]) => fighterOf(id, "south", { at: from, route });
    const crowd = [bound("in-a-hurry", HEAD, HEAD, spot(0, -4.16)), bound("comes-up", spot(0.6, 0), HEAD, spot(1.2, -4.16)), bound("beside", spot(0.03, -0.52), spot(-1.2, 0))];
    const walkers = new Walkers(crowd, new OpenGround(board, space), new Map(), new Map([["in-a-hurry", HEAD]]));
    for (let step = 0; step < 10; step += 1) walkers.goOn(() => 0.1);
    const { at: now, route } = walkers.get("in-a-hurry")!;
    expect(route.at(-1)).toEqual(spot(0, -4.16));
    expect(metresBetween(now, HEAD)).toBeGreaterThan(0.5);
  });

  it("sends whoever idles on the stairs off them for others to come by, away from those, and they don't come back to stand there", () => {
    for (const [idle, from, to] of [[LOW, HEAD, at(2.5, 0)], [HIGH, FOOT, INSIDE], [HIGH, HEAD, at(2.5, 0)]] as const) {
      const { fighters } = sent([fighterOf("idle", "south", { at: idle }), ...everybody(1, () => from)], { ids: ["f0"], to });
      expect(fighters.map(({ route }) => route)).toEqual([[], []]);
      expect(space.sameCell(fighters[1]!.at, to)).toBe(true);
      expect([fighters[0]!.at, ...space.neighbours(fighters[0]!.at)].map(floorUnder)).not.toContain(null);
      expect(levelOf(fighters[0]!.at)).toBe(levelOf(to));
    }
  });

  it("minds nobody on the floor above or below", () => {
    const { fighters } = sent([...everybody(1, () => at(-2.5, 0)), { ...fighterOf("above", "south", { at: at(0.5, 0, UPPER) }) }], { ids: ["f0"], to: at(2.5, 0) });
    expect(space.sameCell(fighters[0]!.at, at(2.5, 0))).toBe(true);
    expect(fighters[1]!.at).toEqual(at(0.5, 0, UPPER));
  });

  it("takes a hex on the floor each is on as a fight begins", () => {
    const [low, high] = [at(0.6, 0.1), at(0.6, 0.1, UPPER)];
    const battle = battleOf([fighterOf("low", "south", { at: low }), fighterOf("high", "south", { at: high })], { board });
    const cells = walk.cellsFor(battle, ["low", "high"]);
    expect([cells.get("low"), cells.get("high")].map((cell) => heightOf(cell as Point))).toEqual([0, STOREY]);
  });
});

/** How nearly somebody looks a way: 1 is straight that way, 0 to its side. */
const looksTo = (facing: Point, way: Point): number => (facing.x * way.x + facing.z * way.z) / (Math.hypot(facing.x, facing.z) * Math.hypot(way.x, way.z));

describe("those who keep watch where a house has storeys", () => {
  it("keep it on any of them, looking to where one comes in", () => {
    const entrance = GUARDED_GROUND.entrance(board, space, 4);
    const levels = new Set<Level>();
    for (let seed = 0; seed < 20; seed += 1) {
      const [home] = GUARDED_GROUND.watches(board, space, entrance, 3, new SeededRandom(seed));
      for (const { at: post, facing } of home?.posts ?? []) {
        const level = levelOf(post);
        levels.add(level);
        // On the ground they look to the door, elsewhere to where the stairs come out; never all the way round.
        const ways = level === 0 ? doorsOf(board).map(({ ground }) => ground.at) : board.stairs.flatMap((stairs) => Object.values(endsOf(stairs))).filter((end) => levelOf(end) === level);
        expect(Math.max(...ways.map((way) => looksTo(facing, facingTo(post, way))))).toBeGreaterThan(0.3);
      }
      expect(new Set(home?.posts.map((post) => `${post.at.x} ${post.at.z} ${heightOf(post.at)}`)).size).toBe(3);
    }
    expect([...levels].toSorted((one, other) => one - other)).toEqual([CELLAR, 0, UPPER]);
  });
});

it("tells the cellar's stairs from those up", () => {
  expect(heightOf(outOfCellar.at)).toBe(-STOREY);
});

describe("what lies under a spot in a house", () => {
  it("is the floor of its storey, and outside the ground", () => {
    for (const level of [UPPER, 0, CELLAR]) expect(heightBelow(board, { ...at(0.5, 0), y: level * STOREY + 1.2 })).toBe(level * STOREY);
    expect(heightBelow(board, { ...OUTSIDE, y: STOREY + 1 })).toBe(0);
  });

  it("is the stairs where they come up through a floor, seen from over that floor too", () => {
    expect(heightBelow(board, { ...LOW, y: STOREY + 1 })).toBeCloseTo(heightOf(LOW));
    const downstairs = at(0.5, -2);
    expect(heightBelow(board, { ...downstairs, y: 1 })).toBeCloseTo(heightOn(outOfCellar, downstairs));
  });

  it("rises on stairs alone, toward their head", () => {
    const { foot, head } = endsOf(up);
    const [here, further] = [LOW, { ...LOW, x: LOW.x + 0.1 }];
    expect(flightAt(board.stairs, here)).toBe(up);
    expect(riseAt(board.stairs, here).x * 0.1).toBeCloseTo(heightOn(up, further) - heightOn(up, here));
    expect(Math.sign(riseAt(board.stairs, here).x)).toBe(Math.sign(head.x - foot.x));
    for (const spot of [at(0.5, 0), FOOT, HEAD, at(0.5, 2, CELLAR)]) {
      expect(flightAt(board.stairs, spot)).toBeUndefined();
      expect(riseAt(board.stairs, spot)).toEqual({ x: 0, z: 0 });
    }
  });
});
