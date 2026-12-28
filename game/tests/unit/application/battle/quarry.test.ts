import { describe, expect, it } from "vitest";
import { goalSigns } from "../../../../src/application/battle/tactics/goalSign";
import type { Point } from "../../../../src/domain/battle/point";
import { isQuarryDown } from "../../../../src/domain/battle/quarry";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf, GOALS } from "../../support/battleFixtures";
import { battleOnFoot } from "../../support/battleOnFoot";

const board = boardOf();
const space = new HexSpace(board);
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
const QUARRY = { sideId: "south", fighterId: "x-cantor", name: "the cantor" };
const battle = () => battleOnFoot({ a: cell(10, 4), "x-cantor": cell(10, 17), "x-guard": cell(3, 18) }, { board, quarry: QUARRY });

describe("somebody whom the band has come to kill", () => {
  it("is pointed to only while one of the band sees them", () => {
    const { session, fighter } = battle();
    expect(goalSigns(session.state, "south", new Set(), GOALS)).toEqual([]);
    expect(goalSigns(session.state, "south", new Set(["x-guard"]), GOALS)).toEqual([]);
    expect(goalSigns(session.state, "south", new Set(["x-cantor"]), GOALS)).toMatchObject([{ id: "x-cantor", name: "The cantor", at: fighter("x-cantor").at }]);
    expect(goalSigns(session.state, "north", new Set(["x-cantor"]), GOALS)).toEqual([]);
  });

  it("lets the band finish whenever it likes once they have fallen, whoever else still stands, and not before", () => {
    const { session, fell, until } = battle();
    const finish = () => session.dispatch({ type: "finish", sideId: "south" });
    fell("x-guard");
    expect(finish()).toMatchObject({ ok: false, refusal: { code: "enemyStanding" } });
    const other = battle();
    other.fell("x-cantor");
    // Nothing ends by itself: there may be more to take.
    other.until(() => false);
    expect(other.session.state.phase).not.toBe("over");
    expect(goalSigns(other.session.state, "south", new Set(["x-cantor", "x-guard"]), GOALS)).toEqual([]);
    expect(isQuarryDown(other.session.state.battle, "south")).toBe(true);
    expect(other.session.dispatch({ type: "finish", sideId: "south" }).ok).toBe(true);
    expect(other.session.state.battle.winner).toBe("south");
    expect(until(() => session.state.phase === "over")).toBe(false);
  });
});
