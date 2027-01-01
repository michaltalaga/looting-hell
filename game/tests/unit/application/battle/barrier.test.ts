import { describe, expect, it } from "vitest";
import { goalSigns } from "../../../../src/application/battle/tactics/goalSign";
import type { Barrier } from "../../../../src/domain/battle/barrier";
import type { Footprint } from "../../../../src/domain/battle/footprint";
import { distanceTo } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import type { TacticalState } from "../../../../src/domain/battle/tacticalState";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf, GOALS } from "../../support/battleFixtures";
import { battleOnFoot } from "../../support/battleOnFoot";

const LEFT: Footprint = { at: { x: 8, z: 16 }, turn: 180, width: 4, depth: 0.5 };
const RIGHT: Footprint = { ...LEFT, at: { x: 12, z: 16 }, turn: 0 };
const HOLDS = 60;
const SHUT: Barrier = { sideId: "south", propId: "leaf", name: "the gate", holds: HOLDS, holdsStill: HOLDS, grounds: [LEFT, RIGHT] };
const board = boardOf({ width: 60, obstacles: [LEFT, RIGHT].map((footprint) => ({ footprint, footing: footprint, height: 6, cover: "heavy" })) });
const space = new HexSpace(board);
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
const NEAR = { a: cell(8, 12), b: cell(12, 12) };
/** So far off, and looking away, that they notice nothing of it. */
const FAR_OFF = { "x-far": cell(56, 18) };

function atTheGate(places: Readonly<Record<string, Point>> = { ...NEAR, ...FAR_OFF }, more: Partial<TacticalState> = {}) {
  const battle = battleOnFoot(places, { board, barrier: SHUT }, more);
  const batter = (...fighterIds: string[]) => battle.session.dispatch({ type: "batter", sideId: "south", fighterIds });
  const left = () => battle.session.state.battle.barrier!.holdsStill;
  return { ...battle, batter, left, isOver: () => battle.session.state.phase === "over" };
}

describe("a shut gate that the band has come to break down", () => {
  it("is gone up to, struck by everybody who was sent, and gives way once it has taken all it holds: that wins the battle, whoever still stands", () => {
    const { batter, until, isOver, session, fighter, heard, told, left } = atTheGate();
    expect(batter("a", "b").ok).toBe(true);
    expect(until(isOver)).toBe(true);
    for (const id of ["a", "b"]) expect(Math.min(...[LEFT, RIGHT].map((leaf) => distanceTo(leaf, fighter(id).at)))).toBeLessThan(1.3);
    const blows = told("battered") as readonly { readonly fighterId: string; readonly harm: number }[];
    expect(new Set(blows.map(({ fighterId }) => fighterId))).toEqual(new Set(["a", "b"]));
    expect(Math.min(...blows.map(({ harm }) => harm))).toBeGreaterThan(0);
    expect(blows.reduce((sum, { harm }) => sum + harm, 0)).toBeGreaterThanOrEqual(HOLDS);
    expect(left()).toBe(0);
    expect(heard.map(({ type }) => type).filter((type) => type !== "battered").slice(-2)).toEqual(["brokenDown", "battleWon"]);
    expect(session.state.battle.winner).toBe("south");
    expect(fighter("x-far").activity).not.toBe("down");
  });

  it("knows from where it was struck last, as it falls away from there", () => {
    const { batter, until, told, session, fighter } = atTheGate();
    batter("a");
    until(() => told("battered").length > 0);
    expect(session.state.battle.barrier!.struckFrom).toEqual(fighter("a").at);
  });

  it("is what the sign over the board leads to, and how much of it still holds, for that side alone", () => {
    const { session, batter, until, told, left } = atTheGate();
    const sign = (sideId: "south" | "north") => goalSigns(session.state, sideId, new Set(), GOALS);
    expect(sign("south")).toMatchObject([{ at: { x: 10, z: 16 }, name: "The gate", left: 1, on: { type: "pointAtBarrier" } }]);
    expect(sign("north")).toEqual([]);
    batter("a");
    until(() => told("battered").length > 1);
    expect(sign("south")).toMatchObject([{ left: left() / HOLDS }]);
  });

  it("isn't struck in a fight, nor by anybody who came for something else, nor by the other side", () => {
    const fighting = atTheGate({ ...NEAR, x: cell(9, 11) }, { phase: "fighting" });
    expect(fighting.batter("a")).toMatchObject({ ok: false, refusal: { code: "stillFought" } });
    const { session } = battleOnFoot(NEAR, { board });
    expect(session.dispatch({ type: "batter", sideId: "south", fighterIds: ["a"] })).toMatchObject({ ok: false, refusal: { code: "nothingToBreakDown" } });
    const other = atTheGate();
    expect(other.session.dispatch({ type: "batter", sideId: "north", fighterIds: ["x-far"] }).ok).toBe(false);
  });

  it("is left alone once they are sent elsewhere", () => {
    const { batter, until, told, send, arrived, left } = atTheGate();
    batter("a");
    until(() => told("battered").length > 0);
    send(cell(8, 6), "a");
    const still = left();
    expect(until(arrived("a"))).toBe(true);
    until(() => false);
    expect(left()).toBe(still);
  });

  it("is heard by those who keep watch near it, and left alone as a fight begins", () => {
    const { batter, until, told, session, left } = atTheGate({ a: cell(8, 12), x: cell(1, 18) });
    batter("a");
    expect(until(() => told("heard").length > 0)).toBe(true);
    expect(until(() => session.state.phase === "fighting")).toBe(true);
    const still = left();
    expect(still).toBeGreaterThan(0);
    until(() => !session.busy);
    session.advance(5);
    expect(left()).toBe(still);
    expect(session.state.battering ?? []).toEqual([]);
  });

  it("has still to be broken down with nobody of the enemy left: that alone ends the battle", () => {
    const { session, fell, until, batter, isOver } = atTheGate();
    fell("x-far");
    until(() => false);
    expect(isOver()).toBe(false);
    expect(session.dispatch({ type: "finish", sideId: "south" }).ok).toBe(false);
    batter("a", "b");
    expect(until(isOver)).toBe(true);
    expect(session.state.battle.winner).toBe("south");
  });
});
