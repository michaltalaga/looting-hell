import { describe, expect, it } from "vitest";
import { TacticalAi } from "../../../../../src/rules/battle/tactics/tacticalAi";
import { boardOf, tacticalContext, walkedBy, weaponOf } from "../../../support/battleFixtures";
import { field, NORTH } from "../../../support/battlefield";
import { fightWith, having, HITTING, orders, sturdy, traitOf } from "../../../support/traitsAtWork";

const RING = traitOf("ring", { points: 3 });
/** Heard all over the boards of these tests. */
const LOUD = 60;
const context = tacticalContext(HITTING(), boardOf({ width: 50 }));
const BELL = having(weaponOf("bell", { noise: LOUD }), RING);
const RINGS = { type: "call", sideId: "south", fighterId: "a", trait: RING.id } as const;

describe("a bell that is rung", () => {
  it("brings those who hear it to where it rang, all of a group, though nobody is hurt by it", () => {
    const { session, context: at, fighter, until, heard } = field([["a", 15, 1]], [["y", 3, 18, NORTH], ["z", 5, 18, NORTH]], { board: boardOf({ width: 50 }), noise: LOUD, traits: { weapons: [RING] } });
    const before = at.space.distance(fighter("y").at, fighter("a").at);
    expect(session.dispatch(RINGS).ok).toBe(true);
    until(() => heard.some(({ type }) => type === "heard"));
    expect(heard.find(({ type }) => type === "heard")).toMatchObject({ whom: "a", who: ["y", "z"] });
    expect(until(() => at.space.distance(fighter("y").at, fighter("a").at) < before - 3)).toBe(true);
  });

  it("is rung in a fight by whoever acts, once a turn and for action points", () => {
    const fight = fightWith([sturdy("a", "south", 10, 8, context), sturdy("x", "north", 10, 12, context)], { a: [BELL] });
    const { state, events } = orders(fight, RINGS, context);
    expect(events).toEqual([{ type: "called", fighterId: "a", weaponId: "bell", trait: RING.id, points: 3 }]);
    const done = { ...state, battle: context.playback.advance(state.battle, 20) };
    expect(() => orders(done, RINGS, context)).toThrow("alreadyUsed");
    expect(() => orders({ ...fight, activation: { fighterId: "a", did: [walkedBy(4)] } }, RINGS, context)).toThrow("tooFewPoints");
  });

  it("can't be rung by somebody without one, nor out of turn", () => {
    const fight = fightWith([sturdy("a", "south", 10, 8, context), sturdy("x", "north", 10, 12, context)], {});
    expect(() => orders(fight, RINGS, context)).toThrow("unknownTrait");
    expect(() => orders({ ...fight, arms: { a: [BELL] }, sideToAct: "north" }, RINGS, context)).toThrow("notYourTurn");
  });

  it("is rung by a guard first where others of theirs who know of nobody would hear it, and else not at all", () => {
    const guards = (more: object) => fightWith([sturdy("a", "south", 10, 8, context), sturdy("x", "north", 10, 12, context), sturdy("y", "north", 40, 12, context)], { x: [BELL] }, { sideToAct: "north", activation: { fighterId: "x", did: [] }, ...more });
    const ai = new TacticalAi();
    expect(ai.decide(guards({ watches: [["x"], ["y"]], unaware: ["y"] }), "north", context)).toEqual({ type: "call", sideId: "north", fighterId: "x", trait: RING.id });
    expect(ai.decide(guards({}), "north", context)?.type).not.toBe("call");
  });
});
