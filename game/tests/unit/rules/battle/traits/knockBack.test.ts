import { describe, expect, it } from "vitest";
import type { TacticalContext } from "../../../../../src/application/battle/tactics/tacticalCommands";
import type { Obstacle } from "../../../../../src/domain/battle/board";
import type { BattleFighter } from "../../../../../src/domain/battle/battleState";
import { metresBetween } from "../../../../../src/domain/battle/point";
import { FreeSpace } from "../../../../../src/rules/battle/free/freeSpace";
import { boardOf, obstacleOn, tacticalContext, weaponOf } from "../../../support/battleFixtures";
import { fightWith, having, HITTING, MISSING, one, strikes, sturdy, told, traitOf } from "../../../support/traitsAtWork";

const CRASH = 5;
const KNOCK = traitOf("knock-back", { metres: 2, crash: CRASH });
const MALLET = having(weaponOf("mallet", { damage: [6, 6] }), KNOCK);
/** Wounds left of thirty after such a blow alone, and after one that ended against something. */
const STRUCK = 24;
const CRASHED = STRUCK - CRASH;

/** Ground on which anybody goes anywhere, as missions have it, with these things on it. */
function ground(obstacles: readonly Obstacle[] = [], dice = HITTING(), more = {}): TacticalContext {
  const board = boardOf({ obstacles, ...more });
  return { ...tacticalContext(dice, board), space: new FreeSpace(board) };
}

/** Somebody with a mallet who strikes at x, one metre north of them, before these others. */
function struckWith(context: TacticalContext, others: readonly BattleFighter[] = [], z = 8, victim: Partial<BattleFighter> = {}) {
  const fight = fightWith([sturdy("a", "south", 10, z, context), sturdy("x", "north", 10, z + 1, context, victim), ...others], { a: [MALLET] });
  const from = one(fight, "x").at;
  const { state, events } = strikes(fight, {}, context);
  return { state, events, from, went: metresBetween(from, one(state, "x").at), knocked: told(events, "knockedBack"), hurt: told(events, "hurt") };
}

describe("a blow that knocks back", () => {
  it("sends whoever is hit straight away from the striker, and hurts them no more where nothing is in the way", () => {
    const { state, from, went, knocked, hurt } = struckWith(ground());
    expect(went).toBeCloseTo(2, 0);
    expect(Math.abs(one(state, "x").at.x - from.x)).toBeLessThan(0.4);
    expect(one(state, "x").at.z).toBeGreaterThan(from.z);
    expect(knocked[0]).not.toHaveProperty("into");
    expect(hurt).toEqual([]);
    expect(one(state, "x").woundsLeft).toBe(STRUCK);
  });

  it("goes a whole cell back on hexes", () => {
    const context = tacticalContext(HITTING());
    const { went, hurt } = struckWith(context);
    expect(went).toBeCloseTo(context.space.metresAStep, 1);
    expect(hurt).toEqual([]);
  });

  it("moves nobody by a miss", () => {
    expect(struckWith(ground([], MISSING()))).toMatchObject({ knocked: [], went: 0 });
  });

  it("hurts whoever ends against a wall", () => {
    const wall = obstacleOn({ x0: 5, z0: 10, x1: 15, z1: 11 });
    const { state, went, knocked, hurt } = struckWith(ground([wall]));
    expect(went).toBeLessThan(1.5);
    expect(one(state, "x").at.z).toBeLessThan(10);
    expect(knocked[0]?.into).toBeNull();
    expect(hurt).toMatchObject([{ fighterId: "x", by: "a", how: "crashed" }]);
    expect(one(state, "x").woundsLeft).toBe(CRASHED);
  });

  it("hurts both when they are sent into somebody, friend or foe, and never leaves them in each other", () => {
    for (const side of ["south", "north"]) {
      const context = ground();
      const { state, knocked, hurt } = struckWith(context, [sturdy("b", side, 10, 10.4, context)]);
      expect(knocked[0]?.into).toBe("b");
      expect(hurt.map(({ fighterId }) => fighterId).toSorted()).toEqual(["b", "x"]);
      expect([one(state, "x").woundsLeft, one(state, "b").woundsLeft]).toEqual([CRASHED, 30 - CRASH]);
      expect(metresBetween(one(state, "x").at, one(state, "b").at)).toBeGreaterThan(0.9);
    }
  });

  it("lets nobody be thrown off the field, and counts its edge for no wall", () => {
    const { state, knocked, hurt } = struckWith(ground(), [], 18.2);
    expect(one(state, "x").at.z).toBeLessThan(20);
    expect(hurt).toEqual([]);
    expect(knocked.every((event) => !("into" in event))).toBe(true);
  });

  it("may fell somebody against a wall whom the blow alone would have left standing", () => {
    const wall = obstacleOn({ x0: 5, z0: 10, x1: 15, z1: 11 });
    const { state, events } = struckWith(ground([wall]), [], 8, { woundsLeft: 8 });
    expect(told(events, "fighterDown")).toEqual([{ type: "fighterDown", fighterId: "x", by: "a" }]);
    expect(one(state, "x").activity).toBe("down");
  });

  it("moves nobody whom the blow has felled", () => {
    expect(struckWith(ground(), [], 8, { woundsLeft: 4 })).toMatchObject({ knocked: [], went: 0 });
  });
});
