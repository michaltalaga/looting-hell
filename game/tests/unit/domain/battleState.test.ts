import { describe, expect, it } from "vitest";
import { findBattleFighter, lyingIn, replaceBattleFighter, wounded } from "../../../src/domain/battle/battleState";
import type { BattleState } from "../../../src/domain/battle/battleState";
import { battleOf, fighterOf } from "../support/battleFixtures";

const struckDown = (battle: BattleState, id: string) => replaceBattleFighter(battle, wounded(findBattleFighter(battle, id)!, 1));
const idsOf = (battle: BattleState) => lyingIn(battle).map(({ id }) => id);

describe("those who have fallen in a battle", () => {
  it("are told in the order they fell, whoever lay there from the start before them", () => {
    const start = battleOf([fighterOf("a", "south"), fighterOf("b", "south"), fighterOf("x", "north"), fighterOf("y", "north", { activity: "down" })]);
    expect(idsOf(start)).toEqual(["y"]);
    expect(idsOf(["x", "a"].reduce(struckDown, start))).toEqual(["y", "x", "a"]);
  });

  it("fall once only, and nobody falls who is only hurt or moves", () => {
    const start = battleOf([fighterOf("a", "south", { wounds: 3, woundsLeft: 3 }), fighterOf("x", "north")]);
    expect(idsOf(struckDown(start, "a"))).toEqual([]);
    expect(struckDown(struckDown(start, "x"), "x").fallen).toEqual(["x"]);
  });
});
