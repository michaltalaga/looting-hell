import { describe, expect, it } from "vitest";
import { OrdersAhead } from "../../../../src/application/battle/tactics/ordersAhead";
import { Chosen } from "../../../../src/application/battle/tactics/player/chosen";
import { Highlights } from "../../../../src/application/battle/tactics/player/highlights";
import { Pointing } from "../../../../src/application/battle/tactics/player/pointing";
import { Sight } from "../../../../src/application/battle/tactics/player/sight";
import { WeaponReach } from "../../../../src/application/battle/tactics/player/weaponReach";
import { NOT_REACHED } from "../../../../src/application/view/battle/boardHighlights";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Board } from "../../../../src/domain/battle/board";
import type { Find } from "../../../../src/domain/battle/plunder";
import type { Point } from "../../../../src/domain/battle/point";
import { metresBetween } from "../../../../src/domain/battle/point";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import type { Weapon } from "../../../../src/domain/battle/weapon";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { FreeSpace } from "../../../../src/rules/battle/free/freeSpace";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { battleOf, boardOf, fighterOf, obstacleOn, tacticalContext, tacticalOf, weaponOf } from "../../support/battleFixtures";
import { battleOnFoot } from "../../support/battleOnFoot";

const HERE: Point = { x: 10, z: 6 };
const ELSEWHERE: Point = { x: 4, z: 15 };
const BLADE = weaponOf("blade");
const PIKE = weaponOf("pike", { reach: 2 });
const BOW: Weapon = { ...weaponOf("bow", { reach: 7 }), shoots: "arrow" };
/** Beyond what a blade reaches, and well within what a bow does. */
const A_BOWSHOT: Point = { x: 10, z: 12 };
/** A house's side, higher than people, across the way to that spot; and a thing no higher than their knees there. */
const HOUSE = obstacleOn({ x0: 8, z0: 8.5, x1: 12, z1: 10.5 });
const BARREL = obstacleOn({ x0: 9.5, z0: 11.5, x1: 10.5, z1: 12.5 }, { height: 0.5 });

const reaches = (cells: readonly Point[], spot: Point) => cells.some((cell) => metresBetween(cell, spot) < 0.3);
const furthest = (cells: readonly Point[], from = HERE) => Math.max(...cells.map((cell) => metresBetween(cell, from)));

/** The ground that weapons reach on a board, of `a` who stands here and `b` elsewhere, each with the arms given. */
function reachOn(board: Board, arms: Readonly<Record<string, readonly Weapon[]>>) {
  const knowledge = { ...tacticalContext(new SeededRandom(1), board), space: new FreeSpace(board) };
  const [a, b] = [fighterOf("a", "south", { at: HERE }), fighterOf("b", "south", { at: ELSEWHERE })];
  const holding = (fighter: BattleFighter) => ({ fighter, arms: arms[fighter.id] ?? [] });
  const stateWith = (more: Partial<TacticalState["battle"]> = {}) => tacticalOf([a, b], { arms, battle: battleOf([a, b], { board, ...more }) });
  return { reach: new WeaponReach(), a: holding(a), b: holding(b), stateWith, knowledge };
}

describe("the ground that weapons reach", () => {
  it("is told apart by hand and by a shot, each as far as the weapon that gets furthest", () => {
    const { reach, a, stateWith, knowledge } = reachOn(boardOf(), { a: [BLADE, PIKE, BOW] });
    const { strike: { cells: strike, circles }, shoot: { cells: shoot } } = reach.of([a], stateWith(), knowledge);
    expect(reaches(strike, A_BOWSHOT)).toBe(false);
    expect(reaches(shoot, A_BOWSHOT)).toBe(true);
    expect(knowledge.space.distance(HERE, strike.reduce((far, cell) => (metresBetween(cell, HERE) > metresBetween(far, HERE) ? cell : far)))).toBeGreaterThan(1.7);
    expect(furthest(shoot)).toBeGreaterThan(3 * furthest(strike) - 1);
    expect(circles).toEqual([{ at: HERE, metres: furthest(strike) }]);
  });

  it("ends at a house, but goes on across what one can shoot over, that itself being a part of it", () => {
    const behind = (board: Board) => {
      const { reach, a, stateWith, knowledge } = reachOn(board, { a: [BOW] });
      return reaches(reach.of([a], stateWith(), knowledge).shoot.cells, A_BOWSHOT);
    };
    expect(behind(boardOf({ obstacles: [HOUSE] }))).toBe(false);
    expect(behind(boardOf({ obstacles: [BARREL] }))).toBe(true);
  });

  it("is none for whoever has both arms full, or for nobody", () => {
    const { reach, a, stateWith, knowledge } = reachOn(boardOf(), { a: [BLADE, BOW] });
    const painting: Find = { id: "painting", lootId: "painting", amount: 1, name: "the painting", propId: "painting", bulk: "hands", worth: 120, at: HERE, carrierId: "a", isKnown: true };
    expect(reach.of([a], stateWith(), knowledge).shoot.cells.length).toBeGreaterThan(0);
    expect(reach.of([a], stateWith({ plunder: { sideId: "south", wayOut: [], finds: [painting] } }), knowledge)).toEqual(NOT_REACHED);
    expect(reach.of([], stateWith(), knowledge)).toEqual(NOT_REACHED);
  });

  it("is that of several together, the very same until one of them stands elsewhere or a door has moved", () => {
    const { reach, a, b, stateWith, knowledge } = reachOn(boardOf(), { a: [BLADE], b: [BLADE] });
    const both = reach.of([a, b], stateWith(), knowledge);
    expect([reaches(both.strike.cells, { x: 10, z: 7.2 }), reaches(both.strike.cells, { x: 4, z: 13.8 })]).toEqual([true, true]);
    expect(new Set(both.strike.cells).size).toBe(both.strike.cells.length);
    expect(reach.of([a, b], stateWith(), knowledge)).toBe(both);
    expect(reach.of([a, { ...b, fighter: { ...b.fighter, at: { x: 6, z: 15 } } }], stateWith(), knowledge)).not.toBe(both);
    const again = reach.of([a, b], stateWith(), knowledge);
    expect(reach.of([a, b], stateWith({ openDoors: ["door"] }), knowledge)).not.toBe(again);
  });
});

/** What is lit up of the weapons' reach for the player, `a` with a bow standing here and an enemy a bowshot away. */
function player(more: Partial<TacticalState> = {}, isFree = true) {
  const board = boardOf();
  const { session } = battleOnFoot({ a: HERE, x: A_BOWSHOT }, { board }, { arms: { a: [BOW], x: [BLADE] }, ...more }, { space: isFree ? new FreeSpace(board) : new HexSpace(board) });
  const sight = new Sight(session, "south");
  const orders = new OrdersAhead({ session, sideId: "south", seen: () => sight.enemies });
  const chosen = new Chosen(session, "south", orders);
  const pointing = new Pointing(session, "south", { sight, orders, chosen });
  return { lit: new Highlights(session, "south", { sight, chosen, pointing, orders }), pointing, orders };
}

const FIGHT = { phase: "fighting", round: 1 } as const;

describe("how far weapons reach, as the player is shown it", () => {
  it("is in a fight that of whoever acts, from where a click would have them stop", () => {
    const { lit, orders, pointing } = player(FIGHT);
    expect(lit.now.reach.shoot.cells).toEqual([]);
    orders.choose("a");
    const standing = lit.now.reach.shoot.cells;
    expect(standing.length).toBeGreaterThan(0);
    const further: Point = { x: 8.2, z: 6.6 };
    const onlyFromThere: Point = { x: 5.5, z: 14.2 };
    expect(reaches(standing, onlyFromThere)).toBe(false);
    pointing.considers({ type: "pointAtCell", at: further });
    expect(reaches(lit.now.reach.shoot.cells, onlyFromThere)).toBe(true);
    // From where they get to with the last of their points there is no shooting any more.
    pointing.considers({ type: "pointAtCell", at: { x: 6, z: 6 } });
    expect(lit.now.reach.shoot.cells).toEqual([]);
  });

  it("is while the band walks about only shown as the player looks the ground over, or points at an enemy", () => {
    const { lit, pointing } = player();
    expect(lit.now.reach.shoot.cells).toEqual([]);
    lit.isLookedOver = true;
    expect(lit.now.reach.shoot.cells.length).toBeGreaterThan(0);
    lit.isLookedOver = false;
    pointing.considers({ type: "pointAtFighter", fighterId: "x" });
    expect(lit.now.reach.shoot.cells.length).toBeGreaterThan(0);
    pointing.considers({ type: "pointAtCell", at: ELSEWHERE });
    expect(lit.now.reach.shoot.cells).toEqual([]);
  });

  it("is not shown on hexes", () => {
    const { lit, orders } = player(FIGHT, false);
    orders.choose("a");
    expect(lit.now.walks.length).toBeGreaterThan(0);
    expect(lit.now.reach).toEqual(NOT_REACHED);
  });
});
