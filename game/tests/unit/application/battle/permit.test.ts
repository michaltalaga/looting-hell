import { describe, expect, it } from "vitest";
import { battleAfter } from "../../../../src/domain/battle/applyTacticalEvent";
import { metresBetween } from "../../../../src/domain/battle/point";
import type { TacticalFact } from "../../../../src/domain/battle/tacticalEvents";
import { field, FRAME, typesOf } from "../../support/battlefield";

const PERMIT = ["permitAsked", "permitHanded", "permitAccepted"];

/** A band of two before two guards who go by its permit, and how far that has come. */
function atTheDoor(more: Parameters<typeof field>[2] = {}) {
  const made = field([["a", 9, 1], ["b", 11, 1]], [["x", 9, 12], ["y", 11, 12]], { letBy: ["x", "y"], ...more });
  const { session, heard, cell, until, fighter } = made;
  const send = (x: number, z: number, ...fighterIds: string[]) => session.dispatch({ type: "send", sideId: "south", fighterIds, to: cell(x, z) });
  const hears = (type: TacticalFact["type"]) => until(() => {
    // They stop at the first sight of the guards, and are sent on.
    if (!heard.some((event) => event.type === type) && ["a", "b"].every((id) => fighter(id).route.length === 0) && !session.state.permit?.shown) send(10, 10, "a", "b");
    return heard.some((event) => event.type === type);
  });
  return { ...made, send, hears };
}

describe("guards who go by the band's permit", () => {
  it("come up to whoever they notice, have the permit from them, read it and step aside, and nobody fights", () => {
    const { session, heard, fighter, hears, until } = atTheDoor();
    expect(hears("permitAsked")).toBe(true);
    const { to } = session.state.permit!.shown!;
    const before = metresBetween(fighter("x").at, fighter(to).at);
    expect(hears("permitHanded")).toBe(true);
    for (const id of ["x", "y"]) expect(metresBetween(fighter(id).at, fighter(to).at)).toBeLessThan(Math.min(before, 3.2));
    const readAt = session.state.battle.clock;
    const stoodAt = fighter("x").at;
    expect(hears("permitAccepted")).toBe(true);
    expect(session.state.battle.clock - readAt).toBeGreaterThan(2);
    until(() => fighter("x").route.length === 0 && fighter("y").route.length === 0);
    expect(metresBetween(fighter("x").at, stoodAt)).toBeGreaterThan(0.5);
    expect(typesOf(heard).filter((type) => PERMIT.includes(type))).toEqual(PERMIT);
    expect(typesOf(heard)).not.toContain("fightBegan");
    expect(session.state.phase).toBe("walking");
    expect(session.state.permit).toEqual({ asking: [], letBy: ["x", "y"], shown: null });
  });

  it("keep the band where it is while they read, and let it go on after that, right past them", () => {
    const { session, heard, fighter, hears, send, cell, until } = atTheDoor();
    hears("permitHanded");
    const { at } = fighter("a");
    expect(send(10, 18, "a", "b")).toMatchObject({ ok: false, refusal: { code: "permitShown" } });
    session.advance(1);
    expect(fighter("a").at).toEqual(at);
    hears("permitAccepted");
    until(() => fighter("x").route.length === 0 && fighter("y").route.length === 0);
    expect(send(10, 18, "a", "b").ok).toBe(true);
    expect(until(() => metresBetween(fighter("a").at, cell(10, 18)) < 2)).toBe(true);
    expect(session.state.phase).toBe("walking");
    expect(typesOf(heard).filter((type) => type === "permitAsked")).toHaveLength(1);
  });

  it("fight whoever attacks them all the same, and go by no permit from then on", () => {
    const { session, hears, until } = atTheDoor();
    hears("permitAccepted");
    session.dispatch({ type: "attack", sideId: "south", fighterIds: ["a"], targetId: "x" });
    expect(until(() => session.state.phase === "fighting")).toBe(true);
    expect(session.state.permit).toMatchObject({ asking: [], letBy: [] });
    expect(session.state.unaware).toEqual([]);
  });

  it("have nothing to do with a fight others have with the band", () => {
    const { session, until, send } = atTheDoor({ watches: [["x"], ["y"]], letBy: ["y"] });
    until(() => {
      if (!session.state.battle.fighters.some(({ sideId, route }) => sideId === "south" && route.length > 0)) send(9, 10, "a");
      return session.state.phase === "fighting";
    });
    expect(session.state.phase).toBe("fighting");
    expect(session.state.unaware).toEqual(["y"]);
    expect(session.state.permit?.asking).toEqual(["y"]);
  });

  it("come to the same when the battle's course is gone through again, and are asked for it anew once it goes back", () => {
    const { session, hears, until, fighter } = atTheDoor();
    hears("permitAccepted");
    until(() => fighter("x").route.length === 0 && fighter("y").route.length === 0);
    expect(battleAfter(session.steps, session.steps.length).permit).toEqual(session.state.permit);
    const asked = session.steps.findIndex(({ events }) => typesOf(events).includes("permitAsked"));
    expect(battleAfter(session.steps, asked).permit).toMatchObject({ asking: ["x", "y"], letBy: [], shown: null });
  });

  it("read it from where they are when something keeps them from coming up", () => {
    const { session, hears } = atTheDoor();
    hears("permitAsked");
    const { state } = session;
    // They never get there: one of them has far to go still.
    session["current"] = { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map((one) => (one.id === "x" ? { ...one, route: [{ x: one.at.x, z: 500 }] } : one)) } };
    for (let passed = 0; passed < 14; passed += FRAME) session.advance(FRAME);
    expect(session.state.permit?.shown?.stage).toBe("read");
    expect(session.state.battle.fighters.every(({ route }) => route.length === 0)).toBe(true);
  });
});
