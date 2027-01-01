import { describe, expect, it } from "vitest";
import { battleAfter } from "../../../../src/domain/battle/applyTacticalEvent";
import type { Barrier } from "../../../../src/domain/battle/barrier";
import { isComingOut } from "../../../../src/domain/battle/comingOut";
import type { Footprint } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import { metresBetween, metresFromWay } from "../../../../src/domain/battle/point";
import type { TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf, fighterOf } from "../../support/battleFixtures";
import { battleOnFoot } from "../../support/battleOnFoot";

const LEFT: Footprint = { at: { x: 8, z: 16 }, turn: 180, width: 4, depth: 0.5 };
const RIGHT: Footprint = { ...LEFT, at: { x: 12, z: 16 }, turn: 0 };
/** In the left half, its front to where the band comes from. */
const DOORWAY: Footprint = { at: { x: 8, z: 16 }, turn: 180, width: 1.3, depth: 0.3 };
const HOLDS = 400;
const board = boardOf({ width: 60, obstacles: [LEFT, RIGHT].map((footprint) => ({ footprint, footing: footprint, height: 6, cover: "heavy" })) });
const space = new HexSpace(board);
const cell = (x: number, z: number) => space.cellAt({ x, z }) as Point;
/** So much weaker than the band that they fall to a blow or two. */
const FRAIL = { wounds: 1, woundsLeft: 1 };

/** A gate with these behind it, each coming out once it has taken so much. */
function gateWith(behind: Readonly<Record<string, number>>, places: Readonly<Record<string, Point>> = { a: cell(12, 12), b: cell(13, 12) }, more: Partial<Barrier> = {}) {
  const barrier: Barrier = {
    sideId: "south",
    propId: "leaf",
    name: "the gate",
    holds: HOLDS,
    holdsStill: HOLDS,
    grounds: [LEFT, RIGHT],
    doorway: DOORWAY,
    behind: Object.entries(behind).map(([id, after]) => ({ who: fighterOf(id, "north", FRAIL), after })),
    ...more,
  };
  const battle = battleOnFoot(places, { board, barrier });
  const { session, told } = battle;
  const batter = (...fighterIds: string[]) => session.dispatch({ type: "batter", sideId: "south", fighterIds });
  return { ...battle, batter, taken: () => HOLDS - session.state.battle.barrier!.holdsStill, out: () => told("cameOut").flatMap((event) => (event.type === "cameOut" ? [event.fighterId] : [])) };
}

describe("those behind a gate", () => {
  it("come out once it has taken enough, and not before", () => {
    const { batter, until, out, taken, session } = gateWith({ x1: 60 });
    expect(session.state.battle.fighters.map(({ id }) => id)).toEqual(["a", "b"]);
    batter("a");
    let before = 0;
    expect(until(() => out().length > 0 || ((before = taken()), false))).toBe(true);
    expect(before).toBeLessThan(60);
    expect(taken()).toBeGreaterThanOrEqual(60);
    expect(session.state.battle.fighters.map(({ id }) => id)).toContain("x1");
  });

  it("notice nobody until they are out of the door, and then whoever is there", () => {
    const { batter, until, session, fighter, out } = gateWith({ x1: 1 });
    batter("a");
    until(() => out().length > 0);
    const behind = fighter("x1").at;
    expect(behind.z).toBeGreaterThan(16);
    until(() => !isComingOut(session.state.battle, fighter("x1")), () => isComingOut(session.state.battle, fighter("x1")) && expect(session.state.phase).toBe("walking"));
    expect(fighter("x1").at.z).toBeLessThan(15);
    expect(until(() => session.state.phase === "fighting")).toBe(true);
    expect(session.state.unaware).toEqual([]);
  });

  it("come one at a time: the next as each round begins of the fight that the first one brought", () => {
    const { batter, until, session, out } = gateWith({ x1: 1, x2: 1, x3: 1 });
    batter("a", "b");
    until(() => out().length > 0);
    until(() => session.state.phase === "fighting", () => session.state.phase === "walking" && expect(out()).toEqual(["x1"]));
    expect(out()).toEqual(["x1", "x2"]);
    const { round } = session.state;
    until(() => out().length > 2, () => {
      if (session.busy || session.state.phase !== "fighting") return;
      const { sideToAct: sideId } = session.state;
      const next = session.state.battle.fighters.find((fighter) => fighter.sideId === sideId && !session.state.spent.includes(fighter.id) && !session.state.unaware.includes(fighter.id));
      if (next && session.dispatch({ type: "activate", sideId, fighterId: next.id }).ok) session.dispatch({ type: "endActivation", sideId });
    });
    expect(out()).toEqual(["x1", "x2", "x3"]);
    expect(session.state.round).toBe(round + 1);
  });

  it("come as it is struck again where nobody is left to fight", () => {
    const { batter, until, session, out, fell, fighter } = gateWith({ x1: 1, x2: 1 });
    batter("a");
    until(() => out().length > 0);
    fell("x1");
    until(() => false);
    // Whoever strikes goes on with it, and that brings the next.
    expect(out()).toEqual(["x1", "x2"]);
    expect(fighter("x2").activity).not.toBe("down");
    expect(session.state.battle.barrier!.behind).toEqual([]);
  });

  it("have the blows at the gate stop until they are out, or it would be down before anybody met them", () => {
    const { batter, until, session, out, told, fighter } = gateWith({ x1: 1 });
    batter("a", "b");
    until(() => out().length > 0);
    const before = told("battered").length;
    expect(until(() => !isComingOut(session.state.battle, fighter("x1")))).toBe(true);
    // A blow on its way as the door opened still lands.
    expect(told("battered").length - before).toBeLessThanOrEqual(1);
  });

  it("go past whoever stands by the door where there is room", () => {
    const { batter, until, fighter, out, told } = gateWith({ x1: 1 }, { a: cell(13, 12), b: cell(9.6, 13.5) });
    const { at } = fighter("b");
    batter("a");
    until(() => out().length > 0);
    expect(told("knockedBack")).toEqual([]);
    expect(fighter("b").at).toEqual(at);
  });

  it("have whoever stands in their way sent back as the door flies open, where there is no going past", () => {
    const shoulderToShoulder = { b: cell(6.8, 13.8), c: cell(8, 13.8), d: cell(9.2, 13.8) };
    const { batter, until, fighter, out, told, session } = gateWith({ x1: 1 }, { a: cell(13, 12), ...shoulderToShoulder });
    batter("a");
    until(() => out().length > 0);
    const [cameOut] = told("cameOut");
    const { from, at } = cameOut as Extract<TacticalSessionEvent, { type: "cameOut" }>;
    const sentBack = told("knockedBack").flatMap((event) => (event.type === "knockedBack" ? [event] : []));
    expect(sentBack.length).toBeGreaterThan(0);
    expect(sentBack.every(({ by }) => by === "x1")).toBe(true);
    until(() => !session.busy);
    for (const id of ["b", "c", "d"] as const) {
      expect(metresFromWay(fighter(id).at, from, at)).toBeGreaterThan(1);
      const wasSentBack = sentBack.some(({ fighterId }) => fighterId === id);
      if (wasSentBack) expect(metresBetween(fighter(id).at, shoulderToShoulder[id])).toBeGreaterThan(0.5);
      else expect(fighter(id).at).toEqual(shoulderToShoulder[id]);
    }
  });

  it("have room before their door: whoever is sent to break the gate down keeps clear of it", () => {
    const { batter, until, told, fighter } = gateWith({}, { a: cell(8, 12), b: cell(8, 11), c: cell(7, 11) });
    batter("a", "b", "c");
    until(() => new Set(told("battered").map((event) => "fighterId" in event && event.fighterId)).size === 3);
    for (const id of ["a", "b", "c"]) expect(Math.abs(fighter(id).at.x - 8)).toBeGreaterThan(1);
  });

  it("stay there once it is broken down: that ends the battle", () => {
    const { batter, until, session, out } = gateWith({ x1: 399 }, undefined, { holdsStill: 10 });
    batter("a", "b");
    expect(until(() => session.state.phase === "over")).toBe(true);
    expect(session.state.battle.winner).toBe("south");
    expect(out()).toEqual([]);
  });

  it("are in the battle's chronicle as they are in the battle", () => {
    const { batter, until, session, out } = gateWith({ x1: 1 });
    batter("a");
    until(() => out().length > 0);
    until(() => session.state.phase === "fighting" && !session.busy);
    const told = battleAfter(session.steps, session.steps.length);
    const standing = (state: typeof told) => state.battle.fighters.map(({ id, at, route }) => ({ id, at, route }));
    expect(standing(told)).toEqual(standing(session.state));
    expect(told.watches).toEqual(session.state.watches);
  });
});
