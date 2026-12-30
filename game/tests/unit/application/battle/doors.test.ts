import { describe, expect, it } from "vitest";
import { handleTacticalCommand } from "../../../../src/application/battle/tactics/tacticalCommands";
import { TacticalSession } from "../../../../src/application/battle/tactics/tacticalSession";
import { battleAfter } from "../../../../src/domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { findBattleFighter } from "../../../../src/domain/battle/battleState";
import type { TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import type { Activation, TacticalState } from "../../../../src/domain/battle/tacticalState";
import { stepsWalked } from "../../../../src/domain/battle/tacticalState";
import { SimpleEventBus } from "../../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { battleOf, fighterOf, tacticalContext, tacticalOf, struckFor, walkedBy } from "../../support/battleFixtures";
import { housed } from "../../support/houses";

const FRAME = 0.05;
/** Longer than any walk over this board takes, in seconds. */
const LONG_ENOUGH = 60;
const { board, at, doors } = housed();
const INSIDE = at(0.5, 0);
const OUTSIDE = at(5.5, 0);
const AT_DOOR = at(3.5, 0);
/** That place, give or take what rounding does to the middle of a hex. */
const about = ({ x, z }: { x: number; z: number }) => ({ x: expect.closeTo(x) as number, z: expect.closeTo(z) as number });

/** A battle on the board with the house: `a` and `b` of the south, and whoever of the north keeps watch. */
function battle(own: Readonly<Record<string, { x: number; z: number }>>, more: Partial<TacticalState> = {}, guards: Readonly<Record<string, { x: number; z: number }>> = {}) {
  const random = new SeededRandom(4);
  const context = { ...tacticalContext(random, board), random };
  const fighters = [...Object.entries(own).map(([id, where]) => fighterOf(id, "south", { at: where })), ...Object.entries(guards).map(([id, where]) => fighterOf(id, "north", { at: where, facing: { x: 1, z: 0 } }))];
  const bus = new SimpleEventBus<TacticalSessionEvent>();
  const heard: TacticalSessionEvent[] = [];
  bus.subscribe((event) => heard.push(event));
  const state = tacticalOf(fighters, { battle: battleOf(fighters, { board }), phase: "walking", round: 0, watches: [Object.keys(guards)], unaware: Object.keys(guards), ...more });
  const session = new TacticalSession(context, bus, state);
  const fighter = (id: string) => findBattleFighter(session.state.battle, id) as BattleFighter;
  const open = () => session.state.battle.openDoors ?? [];
  const until = (holds: () => boolean) => {
    for (let passed = 0; passed < LONG_ENOUGH && !holds(); passed += FRAME) session.advance(FRAME);
    return holds();
  };
  const refusal = (command: Parameters<typeof handleTacticalCommand>[1]) => {
    const outcome = handleTacticalCommand(session.state, command, session.context);
    return outcome.ok ? null : outcome.refusal.code;
  };
  return { session, heard, fighter, open, until, refusal, types: () => heard.map(({ type }) => type) };
}

const send = (to: { x: number; z: number }, ...fighterIds: string[]) => ({ type: "send", sideId: "south", fighterIds, to }) as const;
const useDoor = (doorId: string, ...fighterIds: string[]) => ({ type: "useDoor", sideId: "south", fighterIds, doorId }) as const;

describe("doors while the band walks about freely", () => {
  it("open as somebody comes to them, not as they set out, and stay open behind them", () => {
    const { session, open, until, fighter, heard } = battle({ a: OUTSIDE });
    session.dispatch(send(INSIDE, "a"));
    expect(open()).toEqual([]);
    expect(until(() => open().length > 0)).toBe(true);
    expect(open()).toEqual([doors.east]);
    expect(fighter("a").at.x).toBeGreaterThan(AT_DOOR.x - 0.5);
    expect(until(() => fighter("a").route.length === 0)).toBe(true);
    expect(fighter("a").at.x).toBeCloseTo(INSIDE.x);
    expect(open()).toEqual([doors.east]);
    expect(heard.filter(({ type }) => type === "doorOpened")).toEqual([{ type: "doorOpened", doorId: doors.east, by: "a" }]);
  });

  it("are opened and closed by the nearest of those picked, who goes there and turns to them; the others stay", () => {
    const { session, open, until, fighter, types } = battle({ a: at(8.5, 0), b: OUTSIDE });
    session.dispatch(useDoor(doors.east, "a", "b"));
    expect(until(() => open().includes(doors.east))).toBe(true);
    expect(fighter("a").at).toEqual(about(at(8.5, 0)));
    expect(fighter("b").at).toEqual(about(AT_DOOR));
    expect(fighter("b").facing.x).toBeLessThan(0);
    // Once is all they were sent for.
    session.advance(1);
    expect(open()).toEqual([doors.east]);
    session.dispatch(useDoor(doors.east, "b"));
    expect(until(() => open().length === 0)).toBe(true);
    expect(types().filter((type) => type.startsWith("door"))).toEqual(["doorOpened", "doorClosed"]);
  });

  it("aren't closed on whoever stands in the doorway, but once they are gone", () => {
    const own = { a: AT_DOOR, b: { x: at(3, 0).x - 0.05, z: AT_DOOR.z } };
    const opened = battle(own, { battle: { ...battle(own).session.state.battle, openDoors: [doors.east] } });
    opened.session.dispatch(useDoor(doors.east, "a"));
    opened.session.advance(1);
    expect(opened.open()).toEqual([doors.east]);
    opened.session.dispatch(send(INSIDE, "b"));
    expect(opened.until(() => opened.open().length === 0)).toBe(true);
  });

  it("stay open where whoever was to open them had to come through them to get there", () => {
    const { session, open, until, fighter } = battle({ a: at(4.5, 0), b: AT_DOOR });
    session.dispatch(useDoor(doors.east, "a"));
    expect(until(() => fighter("a").route.length === 0)).toBe(true);
    expect(fighter("a").at.x).toBeLessThan(AT_DOOR.x);
    session.advance(1);
    expect(open()).toContain(doors.east);
    // Nor do they open it again once another closes it.
    session.dispatch(useDoor(doors.east, "b"));
    session.advance(1);
    expect(open()).not.toContain(doors.east);
  });

  it("are left alone by one who is sent elsewhere on the way", () => {
    const { session, open, until, fighter } = battle({ a: OUTSIDE });
    session.dispatch(useDoor(doors.east, "a"));
    session.dispatch(send(at(6.5, 2), "a"));
    expect(until(() => fighter("a").route.length === 0)).toBe(true);
    session.advance(1);
    expect(open()).toEqual([]);
  });

  it("hide the band from who keeps watch behind them until they open", () => {
    const { session, until, types } = battle({ a: OUTSIDE }, {}, { guard: at(-0.5, 0) });
    session.advance(1);
    expect(session.state.phase).toBe("walking");
    session.dispatch(useDoor(doors.east, "a"));
    expect(until(() => session.state.phase === "fighting")).toBe(true);
    expect(types().indexOf("doorOpened")).toBeLessThan(types().indexOf("fightBegan"));
  });

  it("nobody opens who can't get there, nor any that isn't there", () => {
    const { refusal } = battle({ a: OUTSIDE });
    expect(refusal(useDoor("no such door", "a"))).toBe("unknownDoor");
    expect(refusal(useDoor(doors.east))).toBe("nobodySent");
    expect(refusal(useDoor(doors.east, "ghost"))).toBe("unknownFighter");
    const { refusal: crowded } = battle({ a: OUTSIDE }, {}, { inside: at(2.5, 0), outside: AT_DOOR });
    expect(crowded(useDoor(doors.east, "a"))).toBe("nobodySent");
  });
});

describe("doors in a fight", () => {
  const acting = (fighterId: string) => ({ phase: "fighting", round: 1, activation: { fighterId, did: [] } }) as const;

  it("open as the one acting comes through, which costs them nothing", () => {
    const { session, open, until, fighter } = battle({ a: at(4.5, 0) }, acting("a"));
    session.dispatch({ type: "walk", sideId: "south", fighterId: "a", to: at(1.5, 0) });
    expect(open()).toEqual([]);
    expect(until(() => fighter("a").route.length === 0)).toBe(true);
    expect(fighter("a").at).toEqual(about(at(1.5, 0)));
    expect(open()).toEqual([doors.east]);
    expect(session.state.activation?.did).toEqual([walkedBy(3)]);
  });

  it("are opened and closed at once by the one acting right beside them, and by nobody else", () => {
    const { session, open, refusal, fighter } = battle({ a: AT_DOOR, b: OUTSIDE }, acting("a"));
    expect(refusal(useDoor(doors.west))).toBe("notAtDoor");
    session.dispatch(useDoor(doors.east));
    expect(open()).toEqual([doors.east]);
    expect(fighter("a").facing.x).toBeLessThan(0);
    session.dispatch(useDoor(doors.east));
    expect(open()).toEqual([]);
    // Neither cost a step, nor keeps another from acting instead.
    expect(stepsWalked(session.state.activation as Activation)).toBe(0);
    session.dispatch({ type: "activate", sideId: "south", fighterId: "b" });
    expect(refusal(useDoor(doors.east))).toBe("notAtDoor");
  });

  it("stop whoever finds an enemy right behind them on their own side of it, with the steps they didn't take", () => {
    const { session, types, fighter } = battle({ a: OUTSIDE }, { ...acting("a"), unaware: [] }, { hidden: at(2.5, 0) });
    session.dispatch({ type: "walk", sideId: "south", fighterId: "a", to: at(2.5, 0) });
    expect(types()).toContain("walked");
    for (let passed = 0; passed < 5; passed += FRAME) session.advance(FRAME);
    expect(types()).toEqual(["walked", "doorOpened", "stoppedShort"]);
    expect(fighter("a").at).toEqual(about(AT_DOOR));
    expect(session.state.activation).toEqual({ fighterId: "a", did: [walkedBy(2)] });
  });

  it("aren't touched by one who has struck, or while nobody acts", () => {
    expect(battle({ a: AT_DOOR }, { ...acting("a"), activation: { fighterId: "a", did: [struckFor(4)] } }).refusal(useDoor(doors.east))).toBe("nothingLeft");
    expect(battle({ a: AT_DOOR }, { ...acting("a"), activation: null }).refusal(useDoor(doors.east))).toBe("notActing");
  });
});

describe("going back in a battle with doors", () => {
  it("has them as they stood", () => {
    const { session, until, open } = battle({ a: OUTSIDE });
    session.dispatch(useDoor(doors.east, "a"));
    until(() => open().length === 1);
    session.dispatch(send(INSIDE, "a"));
    const opened = session.steps.findIndex(({ events }) => events.some(({ type }) => type === "doorOpened")) + 1;
    expect(battleAfter(session.steps, session.steps.length).battle.openDoors).toEqual([doors.east]);
    session.goBack(opened - 1);
    expect(open()).toEqual([]);
    // Whoever was on the way to the door opens it, as they had arrived there by then.
    expect(until(() => open().length === 1)).toBe(true);
  });
});
