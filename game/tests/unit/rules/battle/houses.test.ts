import { describe, expect, it } from "vitest";
import { obstaclesOf } from "../../../../src/domain/battle/board";
import { doorsOf, isAtDoor } from "../../../../src/domain/battle/doors";
import { covers, spotOf } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import type { PropRule } from "../../../../src/domain/model/battlefield";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { USUAL_PACE } from "../../../../src/rules/battle/tactics/paces";
import { flanking } from "../../../../src/rules/battle/tactics/strikeEdges";
import { TacticalAi } from "../../../../src/rules/battle/tactics/tacticalAi";
import { BandOnFoot } from "../../../../src/rules/battle/freeWalk/bandOnFoot";
import { StandardTacticalRules } from "../../../../src/rules/battle/tactics/standardTacticalRules";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { bestStrike } from "../../../../src/domain/battle/strikes";
import { enemiesWithinReach, walksOf } from "../../../../src/domain/battle/walks";
import type { BattleFields } from "../../../../src/composition/battlefieldProviders";
import { battlefieldOf, gridOf, hexBattlefieldOf } from "../../../../src/composition/battlefieldProviders";
import { BLADE, battleOf, fighterOf, propOf, tacticalContext, tacticalOf, terrainOf, weaponOf } from "../../support/battleFixtures";
import { ACROSS, HOUSE, housed } from "../../support/houses";

const ANYWHERE = { occupied: () => false, stopsAt: () => false };
const { board, middle, at, doors } = housed();
const space = new HexSpace(board);
const [bothOpen, eastOpen] = [space.withOpen([doors.east, doors.west]), space.withOpen([doors.east])];
/** The hexes right at the east door and at the window beside it, inside and out. */
const AT_DOOR = { inside: at(2.5, 0), outside: at(3.5, 0) };
const AT_WINDOW = { inside: at(2.5, 2), outside: at(3.5, 2) };
const isInside = (cell: Point) => covers(HOUSE_GROUND, cell);
const HOUSE_GROUND = { at: middle, width: HOUSE.size.width, depth: HOUSE.size.depth, turn: 0 };

describe("a house on hexes", () => {
  it("has a floor to walk on, and closes only the hexes its end walls run through", () => {
    expect(space.cells.filter(isInside)).toHaveLength(28);
    expect(space.closed).toHaveLength(4);
  });

  it("is come into through its doors alone, however they stand", () => {
    const steps = space.cells.filter(isInside).flatMap((from) => space.neighbours(from).filter((to) => !isInside(to)).map((to) => [from, to] as const));
    expect(steps).toHaveLength(2);
    for (const [from, to] of steps) expect(doorsOf(board).some((door) => isAtDoor(door, from, space) && isAtDoor(door, to, space))).toBe(true);
    const behindTheWall = space.reachable(at(0, -3), Infinity, ANYWHERE).find(({ to }) => space.sameCell(to, at(0, -2)));
    expect(behindTheWall?.steps).toBeGreaterThan(6);
    expect(behindTheWall?.route.some((cell) => space.sameCell(cell, AT_DOOR.outside) || space.sameCell(cell, at(-3.5, 0)))).toBe(true);
  });

  it("hides what is behind its walls and closed doors, and an open door shows it", () => {
    expect(space.canSee(at(0, -4), at(0, 0))).toBe(false);
    expect(space.canSee(at(5.5, 0), at(0.5, 0))).toBe(false);
    expect(space.canSee(at(0.5, 0), at(5.5, 0))).toBe(false);
    expect(eastOpen.canSee(at(5.5, 0), at(0.5, 0))).toBe(true);
    expect(eastOpen.canSee(at(0.5, 0), at(5.5, 0))).toBe(true);
    // Right through the house only once the other door is open too.
    expect(eastOpen.canSee(at(5.5, 0), at(-5.5, 0))).toBe(false);
    expect(bothOpen.canSee(at(5.5, 0), at(-5.5, 0))).toBe(true);
    // Closed again, it hides it again.
    expect(eastOpen.withOpen([]).canSee(at(5.5, 0), at(0.5, 0))).toBe(false);
  });

  it("lets whoever is inside see out of its windows without being seen, but for by one right before the window", () => {
    expect(space.canSee(AT_WINDOW.inside, at(6.5, 2))).toBe(true);
    expect(space.canSee(at(6.5, 2), AT_WINDOW.inside)).toBe(false);
    expect(space.canSee(at(4.5, 2), AT_WINDOW.inside)).toBe(false);
    expect(space.canSee(AT_WINDOW.outside, AT_WINDOW.inside)).toBe(true);
    expect(space.canSee(AT_WINDOW.outside, at(0.5, 2))).toBe(true);
  });

  it("keeps blows from going through its walls and closed doors, but not through a window", () => {
    expect(space.touches(at(0, -3), at(-0.5, -2))).toBe(false);
    expect(space.touches(AT_DOOR.inside, AT_DOOR.outside)).toBe(false);
    expect(eastOpen.touches(AT_DOOR.inside, AT_DOOR.outside)).toBe(true);
    expect(space.touches(AT_WINDOW.inside, AT_WINDOW.outside)).toBe(true);
    expect(space.touches(at(0.5, 0), at(1.5, 0))).toBe(true);
    expect(space.touches(at(0.5, 0), at(2.5, 0))).toBe(false);
  });
});

describe("a fight round a house", () => {
  const context = tacticalContext(new SeededRandom(1), board);
  const ours = (id: string, where: Point) => fighterOf(id, "south", { at: where });
  const theirs = (id: string, where: Point) => fighterOf(id, "north", { at: where });
  const fight = (...fighters: Parameters<typeof tacticalOf>[0]) => tacticalOf(fighters, { battle: battleOf(fighters, { board }), arms: { ours: [weaponOf("Halberd", { reach: 2, damage: [1, 2] })] } });

  it("reaches nobody behind a wall, stops nobody walking by outside, and flanks nobody through it", () => {
    const [inside, outside] = [ours("ours", at(-0.5, -2)), theirs("theirs", at(0, -3))];
    const state = fight(inside, outside);
    expect(enemiesWithinReach(state, inside, context)).toEqual([]);
    expect(walksOf(state.battle, theirs("theirs", at(-2, -3)), 4, context).some(({ to }) => space.sameCell(to, at(2, -3)))).toBe(true);
    const attacker = ours("attacker", at(1, -3));
    expect(flanking({ battle: { ...state.battle, fighters: [inside, outside, attacker] }, attacker, defender: outside, weapon: BLADE, space })).toBe(0);
  });

  it("strikes out of a window", () => {
    const inside = ours("ours", AT_WINDOW.inside);
    expect(enemiesWithinReach(fight(inside, theirs("theirs", at(4.5, 2))), inside, context).map(({ id }) => id)).toEqual(["theirs"]);
  });

  it("lets no shot through its walls and closed doors, but one out of a window or an open door", () => {
    const bow = { arms: { ours: [weaponOf("Bow", { reach: 14, damage: [1, 2] })] } };
    const shotAt = (from: Point, to: Point, open: readonly string[] = []) => {
      const [archer, target] = [ours("ours", from), theirs("theirs", to)];
      const state = tacticalOf([archer, target], { battle: battleOf([archer, target], { board }), ...bow });
      return bestStrike(state, archer, target, { points: 4, blows: 1 }, { ...context, space: space.withOpen(open) }) !== null;
    };
    expect(shotAt(at(0, -5), at(0, 0))).toBe(false);
    expect(shotAt(at(6.5, 0), at(0.5, 0))).toBe(false);
    expect(shotAt(at(6.5, 0), at(0.5, 0), [doors.east])).toBe(true);
    expect(shotAt(AT_WINDOW.inside, at(6.5, 2))).toBe(true);
    // Nor in through one, at somebody whom the shooter can't see there.
    expect(shotAt(at(6.5, 2), AT_WINDOW.inside)).toBe(false);
  });

  it("the computer's fighters come in through a door to whoever is inside", () => {
    const hunted = ours("ours", at(-0.5, -2));
    let at_ = at(1, -3);
    for (let round = 0; round < 6; round += 1) {
      const hunter = theirs("theirs", at_);
      const state = { ...fight(hunted, hunter), sideToAct: "north", activation: { fighterId: "theirs", did: [] } };
      const command = new TacticalAi().decide(state, "north", { ...context, space: bothOpen });
      if (command?.type !== "walk") break;
      at_ = command.to;
    }
    expect(bothOpen.touches(at_, hunted.at)).toBe(true);
    expect(isInside(at_)).toBe(true);
  });
});

describe("walking freely round a house", () => {
  it("takes the band in through a door, nobody through a wall", () => {
    const band = new BandOnFoot(board, space, () => USUAL_PACE, new StandardTacticalRules());
    const ids = ["a", "b", "c"];
    let battle = battleOf(ids.map((id, index) => fighterOf(id, "south", { at: at(index - 1, -4) })), { board });
    const ways = band.waysTo(battle, ids, at(0, 0));
    battle = { ...battle, fighters: battle.fighters.map((fighter) => ({ ...fighter, route: ways.find(({ fighterId }) => fighterId === fighter.id)?.route ?? [] })) };
    expect(battle.fighters.every(({ route }) => route.length > 0)).toBe(true);
    const walls = board.obstacles.flatMap(({ footing }) => footing ?? []);
    for (let moment = 0; moment < 600 && battle.fighters.some(({ route }) => route.length > 0); moment += 1) {
      battle = band.advance(battle, 0.1);
      for (const fighter of battle.fighters) expect(walls.some((wall) => covers(wall, fighter.at))).toBe(false);
    }
    expect(battle.fighters.every(({ at: where, route }) => route.length === 0 && isInside(where))).toBe(true);
  });
});

describe("a house put on a board", () => {
  const field = (...rules: PropRule[]) => terrainOf({ size: { width: 60, depth: 50 }, props: rules });
  const props = [HOUSE, propOf("house-top"), propOf("house-door"), propOf("crate")];
  const theme = { id: "houses", battlefield: { props, terrains: [field()] } };
  const madeBy = ({ generator }: BattleFields) => [1, 2, 3, 4, 5].map((seed) => generator.generate(field({ prop: "house", count: { min: 3, max: 3 }, place: "scatter" }, { prop: "crate", count: { min: 120, max: 120 }, place: "scatter" }), props, new SeededRandom(seed)));
  const [made, onHexes] = [madeBy(battlefieldOf(theme)), madeBy(hexBattlefieldOf(theme))];

  it("can be gone straight through by each of its doors, whichever way it is turned, with nothing in the way", () => {
    for (const one of made) {
      const grid = gridOf(one);
      expect(doorsOf(one)).toHaveLength(6);
      expect(new Set(doorsOf(one).map(({ id }) => id)).size).toBe(6);
      for (const { ground } of doorsOf(one)) {
        const [inside, outside] = [-1, 1].map((metre) => spotOf(ground, 0, metre)) as [Point, Point];
        const through = grid.nearest(inside, ANYWHERE, (cell) => grid.sameCell(cell, outside));
        expect(through?.steps, `${ground.at.x} ${ground.at.z} ${ground.turn}`).toBeLessThan(2.5);
      }
    }
    expect(new Set(made.flatMap(({ pieces }) => pieces.filter(({ propId }) => propId === HOUSE.id).map(({ turn }) => turn))).size).toBeGreaterThan(6);
  });

  it("stands on hexes where each door leads from one to the next, whichever way it is turned, with nothing in the way", () => {
    const turns = new Set<number>();
    for (const one of onHexes) {
      const grid = new HexSpace(one);
      const houses = one.pieces.filter(({ propId }) => propId === HOUSE.id);
      expect(houses).toHaveLength(3);
      for (const { turn } of houses) turns.add(turn);
      expect(doorsOf(one)).toHaveLength(6);
      expect(new Set(doorsOf(one).map(({ id }) => id)).size).toBe(6);
      for (const door of doorsOf(one)) {
        const [inner, outer] = grid.cells.filter((cell) => isAtDoor(door, cell, grid));
        expect(grid.neighbours(inner as Point)).toContainEqual(outer);
      }
      for (const { at: where, turn } of houses) expect(grid.cells.filter((cell) => covers({ at: where, turn, width: HOUSE.size.width, depth: HOUSE.size.depth }, cell))).toHaveLength(28);
    }
    expect(turns.size).toBeGreaterThan(2);
  });

  it("is one piece of scenery, though each part of its walls is an obstacle", () => {
    for (const one of made) expect(one.obstacles).toHaveLength(one.pieces.reduce((sum, { propId, at: where, turn }, piece) => sum + obstaclesOf(props.find(({ id }) => id === propId)!, where, turn, piece).length, 0));
    expect(ACROSS).toBeGreaterThan(1);
  });
});
