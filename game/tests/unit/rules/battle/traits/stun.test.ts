import { describe, expect, it } from "vitest";
import { afterActivation } from "../../../../../src/application/battle/tactics/turns";
import { applyTacticalEvents } from "../../../../../src/domain/battle/applyTacticalEvent";
import type { TacticalState } from "../../../../../src/domain/battle/tacticalState";
import { tacticalContext, weaponOf } from "../../../support/battleFixtures";
import { ails, fightWith, having, HITTING, MISSING, one, orderedToStrike, orders, refusalOf, strikes, sturdy, told, traitOf } from "../../../support/traitsAtWork";

const STUN = traitOf("stun", { share: 0.5 });
const PAN = having(weaponOf("pan", { damage: [8, 8] }), STUN);
const context = tacticalContext(HITTING());
const fight = (more: Partial<TacticalState> = {}) => fightWith([sturdy("a", "south", 10, 8, context), sturdy("b", "south", 4, 4, context), sturdy("x", "north", 10, 9, context), sturdy("y", "north", 4, 16, context)], { a: [PAN], b: [PAN] }, more);

/** The turn of whoever acts is over, and so is whatever that brings. */
const turnOver = (state: TacticalState) => applyTacticalEvents(state, afterActivation(state, state.activation?.fighterId ?? "", context));
/** The turn of this one comes and goes. */
const hasActed = (state: TacticalState, fighterId: string) => turnOver({ ...state, activation: { fighterId, did: [] } });
const mayAct = (state: TacticalState, id: string) => context.turns.isYetToAct(state, one(state, id));

describe("a stunning blow", () => {
  it("is struck only when asked for: a plain one does all of the damage and stuns nobody", () => {
    const plain = strikes(fight());
    expect(ails(plain.state, "x", "stunned")).toBeUndefined();
    expect(one(plain.state, "x").woundsLeft).toBe(22);

    const asked = strikes(fight(), { trait: STUN.id });
    expect(ails(asked.state, "x", "stunned")).toBeDefined();
    expect(one(asked.state, "x").woundsLeft).toBe(26);
  });

  it("stuns nobody when it misses", () => {
    const { state, events } = strikes(fight(), { trait: STUN.id }, tacticalContext(MISSING()));
    expect(told(events, "ailed")).toEqual([]);
    expect(one(state, "x")).toMatchObject({ woundsLeft: 30 });
  });

  it("can be struck once a turn, though plain ones may follow", () => {
    const { state } = strikes(fight(), { trait: STUN.id });
    expect(refusalOf(orderedToStrike(state, { trait: STUN.id }, context))).toBe("alreadyUsed");
    expect(refusalOf(orderedToStrike(state, {}, context))).toBeNull();
  });

  it("isn't known to somebody without such a weapon", () => {
    const state = { ...fight(), arms: {} };
    expect(refusalOf(orderedToStrike(state, { trait: STUN.id }, context))).toBe("unknownTrait");
  });

  it("costs whoever hasn't had their turn yet this round's, and gives them the next", () => {
    let state = turnOver(strikes(fight(), { trait: STUN.id }).state);
    expect(mayAct(state, "x")).toBe(false);
    state = hasActed(state, "y");
    expect([state.round, state.sideToAct]).toEqual([1, "south"]);
    state = hasActed(state, "b");
    expect(state.round).toBe(2);
    expect(mayAct(state, "x")).toBe(true);
  });

  it("costs whoever has had their turn the next round's", () => {
    let state = turnOver(strikes(fight({ spent: ["x", "y", "b"] }), { trait: STUN.id }).state);
    expect(state.round).toBe(2);
    expect(mayAct(state, "x")).toBe(false);
    for (const id of ["a", "b", "y"]) state = hasActed(state, id);
    expect(state.round).toBe(3);
    expect(mayAct(state, "x")).toBe(true);
  });

  it("never strikes the same one twice in a row: not before they have acted again", () => {
    let state = turnOver(strikes(fight(), { trait: STUN.id }).state);
    const again = (now: TacticalState) => refusalOf(orderedToStrike({ ...now, sideToAct: "south", activation: { fighterId: "a", did: [] } }, { trait: STUN.id }, context));
    expect(again(state)).toBe("stunnedLately");
    for (const id of ["y", "b"]) state = hasActed(state, id);
    expect(ails(state, "x", "steady")).toBeDefined();
    expect(again(state)).toBe("stunnedLately");
    expect(again(hasActed(state, "x"))).toBeNull();
  });

  it("lets a round go by in which everybody is stunned", () => {
    const stunned = { kind: "stunned", rounds: 2, by: "a" } as const;
    const state = fightWith([sturdy("a", "south", 10, 8, context, { ails: [stunned] }), sturdy("x", "north", 10, 9, context, { ails: [stunned] })], {});
    const next = hasActed(state, "a");
    expect(next.round).toBe(3);
    expect(["a", "x"].every((id) => mayAct(next, id))).toBe(true);
  });

  it("is over once the fight is", () => {
    const { state } = strikes(fight(), { trait: STUN.id });
    expect(ails(applyTacticalEvents(state, [{ type: "fightEnded" }]), "x", "stunned")).toBeUndefined();
  });

  it("of somebody who knows how loses nothing: their own trait of a kind counts, not the weapon's", () => {
    const own = traitOf("stun", { share: 1 }, { id: "their-own", with: ["pan"] });
    const state = fightWith([sturdy("a", "south", 10, 8, context, { traits: [own] }), sturdy("x", "north", 10, 9, context)], { a: [PAN] });
    expect(refusalOf(orderedToStrike(state, { trait: STUN.id }, context))).toBe("unknownTrait");
    expect(one(strikes(state, { trait: own.id }).state, "x").woundsLeft).toBe(22);
    const withoutPan = { ...state, arms: { a: [weaponOf("stick")] } };
    expect(refusalOf(orderedToStrike(withoutPan, { trait: own.id }, context))).toBe("unknownTrait");
    expect(() => orders(state, { type: "call", sideId: "south", fighterId: "a", trait: own.id }, context)).toThrow("unknownTrait");
  });
});
