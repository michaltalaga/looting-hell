import { describe, expect, it } from "vitest";
import { handleTacticalCommand } from "../../../../../src/application/battle/tactics/tacticalCommands";
import { applyTacticalEvents } from "../../../../../src/domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../../../src/domain/battle/battleState";
import type { TacticalState } from "../../../../../src/domain/battle/tacticalState";
import { AVERAGE, tacticalContext, walkedBy, weaponOf } from "../../../support/battleFixtures";
import { fightWith, having, HITTING, one, orderedToStrike, orders, refusalOf, strikes, sturdy, told, traitOf } from "../../../support/traitsAtWork";

/** A shot takes two of six points, and loading again four: the two fill a turn. */
const GUN = having(weaponOf("gun", { reach: 8, points: 2, damage: [3, 3] }), traitOf("loads", { points: 4 }));
const CLUB = weaponOf("club", { points: 2, damage: [1, 1] });
const context = tacticalContext(HITTING());
const fight = (more: Partial<TacticalState> = {}, shooter: Partial<BattleFighter> = {}) => fightWith([sturdy("a", "south", 10, 4, context, shooter), sturdy("b", "south", 4, 4, context), sturdy("x", "north", 10, 9, context)], { a: [GUN, CLUB] }, more);
const LOAD = { type: "load", sideId: "south", fighterId: "a", weaponId: "gun" } as const;
/** After a step there is a point too little to load again. */
const STEPPED = { activation: { fighterId: "a", did: [walkedBy(1)] } };
/** The turn of the shooter ends after a shot. */
const shotAndDone = (state: TacticalState) => orders(strikes(state).state, { type: "endActivation", sideId: "south" }, context);
const nextTurnOf = (state: TacticalState): TacticalState => ({ ...state, spent: [], sideToAct: "south", activation: { fighterId: "a", did: [] } });

describe("a weapon that has to be loaded", () => {
  it("comes loaded, so that the first shot takes only what a shot does, and is loaded again as the turn ends", () => {
    expect(told(strikes(fight()).events, "swung")[0]).toMatchObject({ points: 2, empties: true });
    const { state, events } = shotAndDone(fight());
    expect(told(events, "loaded")).toEqual([{ type: "loaded", fighterId: "a", weaponId: "gun" }]);
    expect(one(state, "a").unloaded ?? []).toEqual([]);
    expect(told(strikes(nextTurnOf(state)).events, "swung")[0]).toMatchObject({ points: 2 });
  });

  it("is shot twice in a turn only by somebody with the points for loading it between", () => {
    const { state } = strikes(fight({}, { stats: { ...AVERAGE, points: 8 } }));
    expect(one(state, "a").unloaded).toEqual(["gun"]);
    expect(told(strikes(state).events, "swung")[0]).toMatchObject({ points: 6 });
  });

  it("stays empty when too little is left for it, and the next shot takes the loading too", () => {
    const { state, events } = shotAndDone(fight(STEPPED));
    expect(told(events, "loaded")).toEqual([]);
    expect(one(state, "a").unloaded).toEqual(["gun"]);
    expect(told(strikes(nextTurnOf(state)).events, "swung")[0]).toMatchObject({ points: 6 });
    expect(refusalOf(orderedToStrike({ ...nextTurnOf(state), ...STEPPED }, {}, context))).toBe("tooFewPoints");
  });

  it("is loaded when told to, for the same points, and whoever did it goes on with what is left of their turn", () => {
    const shot = strikes(fight({}, { stats: { ...AVERAGE, points: 8 } })).state;
    const { state, events } = orders(shot, LOAD, context);
    expect(told(events, "loaded")).toEqual([{ type: "loaded", fighterId: "a", weaponId: "gun", points: 4 }]);
    expect(state.activation?.fighterId).toBe("a");
    // Two of the eight are left: enough for a shot, now that it is loaded.
    expect(told(strikes(state).events, "swung")[0]).toMatchObject({ points: 2 });
    expect(refusalOf(handleTacticalCommand(state, LOAD, context))).toBe("nothingToLoad");
  });

  it("isn't loaded for more points than are left, nor by anybody whose turn it isn't", () => {
    const { state } = strikes(fight(STEPPED));
    expect(refusalOf(handleTacticalCommand(state, LOAD, context))).toBe("tooFewPoints");
    expect(refusalOf(handleTacticalCommand({ ...state, activation: { fighterId: "b", did: [] } }, LOAD, context))).toBe("notActing");
    expect(refusalOf(handleTacticalCommand(fight(), LOAD, context))).toBe("nothingToLoad");
    expect(refusalOf(handleTacticalCommand(fight(), { ...LOAD, weaponId: "club" }, context))).toBe("nothingToLoad");
  });

  it("is a deed of their turn: whoever has loaded has begun it", () => {
    const empty = fight({}, { unloaded: ["gun"] });
    const { state } = orders(empty, LOAD, context);
    expect(refusalOf(handleTacticalCommand(state, { type: "deactivate", sideId: "south" }, context))).toBe("alreadyBegun");
  });

  it("takes fewer points of somebody quick at it", () => {
    const quick = { traits: [traitOf("loads", { points: 3 }, { id: "quick", with: ["gun"] })] };
    expect(told(shotAndDone(fight(STEPPED, quick)).events, "loaded")).toHaveLength(1);
  });

  it("holds up no other weapon of theirs", () => {
    const state = fightWith([sturdy("a", "south", 10, 8, context, { unloaded: ["gun"] }), sturdy("x", "north", 10, 9, context)], { a: [GUN, CLUB] }, { activation: { fighterId: "a", did: [walkedBy(3)] } });
    expect(told(strikes(state).events, "swung")[0]).toMatchObject({ weaponId: "club" });
  });

  it("is loaded again once nobody fights", () => {
    expect(one(applyTacticalEvents(strikes(fight(STEPPED)).state, [{ type: "fightEnded" }]), "a").unloaded ?? []).toEqual([]);
  });

  it("isn't loaded after a blow struck out of the blue, which is no turn", () => {
    const { state, events } = strikes(fight({ activation: { fighterId: "a", did: [], isFree: true } }));
    expect(told(events, "loaded")).toEqual([]);
    expect(one(state, "a").unloaded).toEqual(["gun"]);
  });
});
