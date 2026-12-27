import { describe, expect, it } from "vitest";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import { FootLights } from "../../../../src/presentation/battle/footLight";
import { battleOf, fighterOf } from "../../support/battleFixtures";

/** Seconds to a frame. */
const STEP = 1 / 60;
/** Longer than any light takes to change, in seconds. */
const LONG = 5;

const mine = fighterOf("mine", "south", { at: { x: 4, z: 6 } });
const foe = fighterOf("foe", "north", { at: { x: 9, z: 6 } });

/** The lights of a battle, asked for frame after frame. */
function lit() {
  const lights = new FootLights();
  return (seconds: number, fighters: readonly BattleFighter[] = [mine, foe], atRest: readonly string[] = [], bound: readonly Point[] = [], active: readonly string[] = []) => lights.follow({ state: battleOf(fighters), active: new Set(active), atRest: new Set(atRest), bound, sideIndex: (sideId) => (sideId === "south" ? 0 : 1) }, seconds);
}

describe("the light at fighters' feet", () => {
  it("lies where each stands, in one colour for the player's own and another for the enemy", () => {
    const friend = fighterOf("friend", "south", { at: { x: 1, z: 1 } });
    const [one, enemy, other] = lit()(STEP, [mine, foe, friend]);
    expect([one!.at, enemy!.at, other!.at]).toEqual([mine.at, foe.at, friend.at]);
    expect(one!.colour).toBe(other!.colour);
    expect(enemy!.colour).not.toBe(one!.colour);
    expect(enemy!.strength).toBe(one!.strength);
  });

  it("sinks little by little once somebody has acted, keeping its colour, and rises again with the next round", () => {
    const follow = lit();
    const [full, foes] = follow(STEP);
    const [sinking] = follow(STEP, [mine, foe], ["mine"]);
    const [low, foesStill] = follow(LONG, [mine, foe], ["mine"]);
    expect(sinking!.strength).toBeLessThan(full!.strength);
    expect(low!.strength).toBeLessThan(sinking!.strength);
    expect(low!.strength).toBeGreaterThan(0);
    expect(low!.colour).toBe(full!.colour);
    expect(foesStill).toEqual(foes);
    const [rising] = follow(STEP);
    expect(rising!.strength).toBeGreaterThan(low!.strength);
    expect(rising!.strength).toBeLessThan(full!.strength);
    expect(follow(LONG)[0]).toEqual(full);
  });

  it("is far stronger on whoever's move it is than on those who only may act, of either side", () => {
    const follow = lit();
    const [waiting] = follow(STEP);
    const [acting, foeWaiting] = follow(LONG, [mine, foe], [], [], ["mine"]);
    expect(acting!.strength).toBeGreaterThan(1.5 * waiting!.strength);
    expect(foeWaiting!.strength).toBe(waiting!.strength);
    const [mineAgain, foeActing] = follow(LONG, [mine, foe], [], [], ["foe"]);
    expect(foeActing!.strength).toBe(acting!.strength);
    expect(mineAgain!.strength).toBe(waiting!.strength);
  });

  it("lies weakly, in the player's colour, wherever one of theirs is bound", () => {
    const [bound, full] = lit()(STEP, [mine, foe], [], [{ x: 7, z: 8 }]);
    expect(bound).toMatchObject({ at: { x: 7, z: 8 }, colour: full!.colour });
    expect(bound!.strength).toBeGreaterThan(0);
    expect(bound!.strength).toBeLessThan(full!.strength);
  });

  it("stays weakly, in the enemy's colour, where one of them was last seen", () => {
    const lights = new FootLights();
    const [left, , full] = lights.follow({ state: battleOf([mine, foe]), active: new Set(), atRest: new Set(), bound: [], lastSeen: [{ x: 2, z: 9 }], sideIndex: (sideId) => (sideId === "south" ? 0 : 1) }, STEP);
    expect(left).toMatchObject({ at: { x: 2, z: 9 }, colour: full!.colour });
    expect(left!.strength).toBeGreaterThan(0);
    expect(left!.strength).toBeLessThan(full!.strength);
  });

  it("goes out as they fall, whether they had acted or not", () => {
    const follow = lit();
    const [full] = follow(STEP);
    const fallen = [{ ...mine, activity: "down" as const, woundsLeft: 0 }, foe];
    const [going] = follow(STEP, fallen);
    expect(going!.at).toEqual(mine.at);
    expect(going!.strength).toBeLessThan(full!.strength);
    expect(follow(LONG, fallen).map(({ at }) => at)).toEqual([foe.at]);
    expect(lit()(STEP, fallen, ["mine"]).map(({ at }) => at)).toEqual([foe.at]);
  });

  it("is there at once, as strong as it should be, for somebody who comes into sight", () => {
    const follow = lit();
    const [, low] = follow(STEP, [mine, foe], ["foe"]);
    expect(follow(STEP, [mine], ["foe"])).toHaveLength(1);
    expect(follow(STEP, [mine, foe], ["foe"])[1]).toEqual(low);
    follow(STEP, [mine]);
    expect(follow(STEP)[1]!.strength).toBeGreaterThan(low!.strength);
  });
});
