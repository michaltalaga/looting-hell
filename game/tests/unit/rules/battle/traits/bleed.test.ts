import { describe, expect, it } from "vitest";
import { afterActivation } from "../../../../../src/application/battle/tactics/turns";
import { applyTacticalEvents } from "../../../../../src/domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../../../src/domain/battle/battleState";
import type { TacticalFact } from "../../../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../../../src/domain/battle/tacticalState";
import { tacticalContext, weaponOf } from "../../../support/battleFixtures";
import { ails, fightWith, having, HITTING, MISSING, one, strikes, sturdy, told, traitOf } from "../../../support/traitsAtWork";

const BLEED = traitOf("bleed", { damage: 4, rounds: 3 });
const CLEAVER = having(weaponOf("cleaver", { damage: [6, 6] }), BLEED);
const context = tacticalContext(HITTING());
const fight = (victim: Partial<BattleFighter> = {}) => fightWith([sturdy("a", "south", 10, 8, context), sturdy("x", "north", 10, 9, context, victim)], { a: [CLEAVER] });

/** Plays rounds in which nobody does anything, and tells what they brought. */
function roundsGoBy(state: TacticalState, rounds: number): { readonly state: TacticalState; readonly events: readonly TacticalFact[] } {
  const all: TacticalFact[] = [];
  let now = state;
  for (let turn = 0; turn < rounds * 2 && now.phase === "fighting"; turn += 1) {
    const fighterId = turn % 2 === 0 ? "a" : "x";
    const events = afterActivation({ ...now, activation: { fighterId, did: [] } }, fighterId, context);
    now = applyTacticalEvents(now, events);
    all.push(...events);
  }
  return { state: now, events: all };
}

describe("a cut that bleeds", () => {
  it("costs whoever is hit blood as each of the next rounds ends, and then stops", () => {
    const cut = strikes(fight()).state;
    expect(one(cut, "x").woundsLeft).toBe(24);
    expect(one(roundsGoBy(cut, 1).state, "x").woundsLeft).toBe(20);
    const later = roundsGoBy(cut, 5);
    expect(one(later.state, "x").woundsLeft).toBe(12);
    expect(told(later.events, "hurt")).toHaveLength(3);
    expect(told(later.events, "hurt")[0]).toMatchObject({ fighterId: "x", by: "a", how: "bleeding" });
    expect(ails(later.state, "x", "bleeding")).toBeUndefined();
  });

  it("begins again at the next cut, and bleeds no faster for it", () => {
    const once = roundsGoBy(strikes(fight()).state, 2).state;
    const twice = strikes({ ...once, sideToAct: "south", spent: [], activation: { fighterId: "a", did: [] } }).state;
    expect(ails(twice, "x", "bleeding")).toMatchObject({ rounds: 3, amount: 4 });
  });

  it("doesn't come of a miss, nor of a blow at bones", () => {
    expect(ails(strikes(fight(), {}, tacticalContext(MISSING())).state, "x", "bleeding")).toBeUndefined();
    const bones = strikes(fight({ traits: [traitOf("bloodless")] }));
    expect(one(bones.state, "x").woundsLeft).toBe(24);
    expect(ails(bones.state, "x", "bleeding")).toBeUndefined();
  });

  it("may be the end of somebody, and with the last of a side, of the fight", () => {
    const { state, events } = roundsGoBy(strikes(fight({ woundsLeft: 9 })).state, 1);
    expect(told(events, "fighterDown")).toEqual([{ type: "fighterDown", fighterId: "x", by: "a" }]);
    expect(state.phase).toBe("walking");
  });

  it("loses the battle for a band whose last bleeds out", () => {
    const bleeding = { ails: [{ kind: "bleeding", amount: 4, rounds: 2, by: "x" }], woundsLeft: 3 } as const;
    const state = fightWith([sturdy("a", "south", 10, 8, context, bleeding), sturdy("x", "north", 10, 9, context)], {});
    expect(roundsGoBy(state, 1).state).toMatchObject({ phase: "over", battle: { winner: "north" } });
  });
});
