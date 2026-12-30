import { describe, expect, it } from "vitest";
import { FighterMoves } from "../../../../src/application/battle/tactics/fighterMoves";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Board } from "../../../../src/domain/battle/board";
import { METRES_A_STEP, metresBetween } from "../../../../src/domain/battle/point";
import type { Point } from "../../../../src/domain/battle/point";
import type { TacticalKnowledge } from "../../../../src/domain/battle/ports/tacticalRules";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { FreeSpace } from "../../../../src/rules/battle/free/freeSpace";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf, fighterOf, obstacleOn, struckFor, tacticalContext, tacticalOf } from "../../support/battleFixtures";

const HERE: Point = { x: 5, z: 10 };
/** As far as an average fighter's whole turn takes them, in metres. */
const FAR = 4 * METRES_A_STEP;
const fighter = fighterOf("a", "south", { at: HERE });

function movesOn(board: Board, others: readonly BattleFighter[] = [], isFree = true): { readonly moves: FighterMoves; readonly knowledge: TacticalKnowledge } {
  const knowledge = { ...tacticalContext(new SeededRandom(1), board), space: isFree ? new FreeSpace(board) : new HexSpace(board), edges: [] };
  return { moves: new FighterMoves(tacticalOf([fighter, ...others]), fighter, { fighterId: fighter.id, did: [] }, knowledge), knowledge };
}

describe("what a fighter can be told to do where nobody sees any cells", () => {
  it("is to walk to the very spot pointed at, where they get that far", () => {
    const { moves } = movesOn(boardOf());
    const spot = { x: 7.6, z: 11.3 };
    const going = moves.goingTo(spot)!;
    expect(metresBetween(going.to, spot)).toBeLessThan(0.3);
    expect(going.route.at(-1)).toEqual(going.to);
    expect(going.beyond).toEqual([]);
  });

  it("is to go as far as they can toward a spot further off, the rest of the way being told apart", () => {
    const { moves } = movesOn(boardOf());
    const spot = { x: 15, z: 10 };
    const going = moves.goingTo(spot)!;
    expect(metresBetween(HERE, going.to)).toBeGreaterThan(FAR - 0.6);
    expect(metresBetween(HERE, going.to)).toBeLessThan(FAR + 0.3);
    expect(going.beyond[0]).toEqual(going.to);
    expect(metresBetween(going.beyond.at(-1)!, spot)).toBeLessThan(0.3);
  });

  it("is to stand right by a wall that is pointed at, and nothing for a spot far inside one, or off the board", () => {
    const { moves } = movesOn(boardOf({ obstacles: [obstacleOn({ x0: 7, z0: 6, x1: 12, z1: 14 })] }));
    const going = moves.goingTo({ x: 7.1, z: 10 })!;
    expect(going.to.x).toBeLessThan(7);
    expect(metresBetween(going.to, { x: 7.1, z: 10 })).toBeLessThan(0.8);
    expect(moves.goingTo({ x: 9.5, z: 10 })).toBeNull();
    expect(moves.goingTo({ x: -3, z: 10 })).toBeNull();
  });

  it("is to strike whoever they reach or can come up to, from the nearest spot that will do", () => {
    const [beside, near, far] = [fighterOf("beside", "north", { at: { x: 5, z: 11.1 } }), fighterOf("near", "north", { at: { x: 8.5, z: 10 } }), fighterOf("far", "north", { at: { x: 16, z: 10 } })];
    const { moves, knowledge } = movesOn(boardOf(), [beside, near, far]);
    expect(moves.aims.map(({ fighterId }) => fighterId)).toEqual(["beside", "near"]);
    expect(moves.targets).toEqual([beside.at, near.at]);
    expect(moves.comeTo("beside")).toBeNull();
    expect(moves.comeTo("far")).toBeNull();
    const { to, route } = moves.comeTo("near")!;
    expect(route.at(-1)).toEqual(to);
    expect(knowledge.space.touches(to, near.at)).toBe(true);
    // No nearer to them than need be.
    expect(metresBetween(to, near.at)).toBeGreaterThan(METRES_A_STEP);
  });

  it("is to strike from where a way would have them stop, unless they would have no strike left by then", () => {
    const { moves, knowledge } = movesOn(boardOf());
    const going = moves.goingTo({ x: 6.4, z: 10.6 })!;
    expect(moves.strikingAfter(null)?.at).toEqual(HERE);
    expect(moves.strikingAfter(going)?.at).toEqual(going.to);
    // One action point left is too few for any blow.
    expect(moves.strikingAfter(moves.goingTo({ x: 7.6, z: 11.3 }))).toBeNull();
    const done = new FighterMoves(tacticalOf([fighter]), fighter, { fighterId: fighter.id, did: [struckFor(4)] }, knowledge);
    expect(done.strikingAfter(null)).toBeNull();
  });

  it("says how many action points each way and each strike takes, the way up to the enemy counted in", () => {
    const [beside, near] = [fighterOf("beside", "north", { at: { x: 5, z: 11.1 } }), fighterOf("near", "north", { at: { x: 7.5, z: 10 } })];
    const { moves } = movesOn(boardOf(), [beside, near]);
    expect(moves.goingTo({ x: 5, z: 9 })?.cost).toBe("1 point");
    expect(moves.goingTo({ x: 5, z: 6 })?.cost).toBe("4 points");
    const points = Object.fromEntries(moves.aims.map((aim) => [aim.fighterId, aim.points]));
    // Two blows with the four there are, or a step and what that leaves room for.
    expect(points["beside"]).toBe(moves.aims.find(({ fighterId }) => fighterId === "beside")?.odds.points);
    expect(points["near"]).toBeGreaterThan(points["beside"]!);
  });

  it("is nothing of the kind on hexes, where a cell is picked first", () => {
    const { moves } = movesOn(boardOf(), [fighterOf("near", "north", { at: { x: 8.5, z: 10 } })], false);
    expect(moves.goingTo({ x: 7, z: 10 })).toBeNull();
    expect(moves.comeTo("near")).toBeNull();
    expect(moves.aims).toEqual([]);
  });
});
