import { describe, expect, it } from "vitest";
import type { BattleFighter, BattleState } from "../../../src/domain/battle/battleState";
import type { Find } from "../../../src/domain/battle/plunder";
import type { TacticalFact } from "../../../src/domain/battle/tacticalEvents";
import type { TacticalState } from "../../../src/domain/battle/tacticalState";
import { UNSEEN } from "../../../src/domain/model/death";
import { deathsIn } from "../../../src/domain/rules/deaths";
import { WAYS_TO_DIE } from "../../../src/rules/standard/deaths/waysToDie";
import { DeathStep } from "../../../src/rules/standard/postBattle/deathStep";
import { InjuryStep } from "../../../src/rules/standard/postBattle/injuryStep";
import { INJURY_TABLE } from "../../../src/rules/standard/injuries";
import { STANDARD_STATS } from "../../../src/rules/standard/stats";
import { battleOf, fighterOf, tacticalOf } from "../support/battleFixtures";
import { context, d100, fighterNamed, newCampaign, report, ScriptedRandom, stepContext } from "../support/fixtures";

const WAY_OUT = { wayOut: [], sideId: "south" };
const CANDLESTICK: Find = { id: "find", lootId: "candlestick", amount: 1, name: "the candlestick", propId: "candlestick", bulk: "pocket", worth: 20, at: { x: 1, z: 1 }, carrierId: null };
const TANNEKE = fighterOf("tanneke", "south", { wounds: 4, woundsLeft: 4 });
const HANS = fighterOf("hans", "south", { at: { x: 11, z: 10 } });
const IMP = fighterOf("imp", "north", { name: "Imp", wounds: 6, woundsLeft: 6 });
const HOUND = fighterOf("hound", "north", { name: "Hound" });

const strike = (attackerId: string, defenderId: string, wounds: number): readonly TacticalFact[] => [
  { type: "struck", attackerId, defenderId, weaponId: "club", result: wounds > 0 ? "wounded" : "missed", wounds },
  { type: "strikeRolled", attackerId, defenderId, weaponName: "club", attacks: 1, hits: wounds > 0 ? 1 : 0, criticals: 0, wounds },
];
const felled = (fighterId: string, by: string, wounds = 9): readonly TacticalFact[] => [...strike(by, fighterId, wounds), { type: "fighterDown", fighterId, by }];
const round = (number: number): TacticalFact => ({ type: "roundStarted", round: number, sideId: "south" });

interface Setting {
  readonly fighters?: readonly BattleFighter[];
  readonly battle?: Partial<BattleState>;
  readonly state?: Partial<TacticalState>;
}

/** How Tanneke died after these things had happened, struck down by the imp. */
function deathAfter(events: readonly TacticalFact[], { fighters = [TANNEKE, HANS, IMP, HOUND], battle, state }: Setting = {}, last: readonly TacticalFact[] = [...strike("imp", "tanneke", 1), ...felled("tanneke", "imp")]) {
  const opening: TacticalFact = { type: "battleOpened", battle: tacticalOf([], { ...state, battle: battleOf(fighters, battle) }) };
  return deathsIn({ sideId: "south", events: [opening, ...events, ...last] }, ["tanneke"], WAYS_TO_DIE).get("tanneke");
}

describe("how somebody died in a battle", () => {
  it("is by whoever felled them, where there is nothing better to tell", () => {
    expect(deathAfter([])).toEqual({ kind: "by-a-foe", of: { foe: "Imp" } });
  });

  it("is with what they had come for on their back, whatever else they did", () => {
    const prize = { ...WAY_OUT, propId: "reliquary", name: "the toe", at: { x: 1, z: 1 }, carrierId: null };
    expect(deathAfter([{ type: "prizeTaken", fighterId: "tanneke" }, ...felled("hound", "tanneke")], { battle: { prize } })).toEqual({ kind: "with-the-prize", of: { prize: "the toe" } });
    expect(deathAfter([{ type: "prizeTaken", fighterId: "hans" }], { battle: { prize } })?.kind).toBe("by-a-foe");
  });

  it("is with both hands full, unless they had put it down", () => {
    const plunder = { ...WAY_OUT, finds: [{ ...CANDLESTICK, name: "the painting", bulk: "hands" as const }] };
    const taken: TacticalFact = { type: "findTaken", findId: "find", fighterId: "tanneke" };
    expect(deathAfter([taken], { battle: { plunder } })).toEqual({ kind: "hands-full", of: { loot: "the painting" } });
    expect(deathAfter([taken, { type: "findsDropped", fighterId: "tanneke", laid: [{ findId: "find", at: { x: 1, z: 1 } }] }, round(2), round(3)], { battle: { plunder } })?.kind).toBe("by-a-foe");
  });

  it("is of going back for a thing with a fight on, but not of one taken long before, or in peace, or by somebody else", () => {
    const battle = { plunder: { ...WAY_OUT, finds: [CANDLESTICK] } };
    const taken = (fighterId: string): TacticalFact => ({ type: "findTaken", findId: "find", fighterId });
    expect(deathAfter([taken("tanneke"), round(2)], { battle })).toEqual({ kind: "went-back", of: { loot: "the candlestick" } });
    expect(deathAfter([taken("tanneke"), round(2), round(3)], { battle })?.kind).toBe("by-a-foe");
    expect(deathAfter([taken("tanneke")], { battle, state: { phase: "walking" } })?.kind).toBe("by-a-foe");
    expect(deathAfter([taken("hans")], { battle })?.kind).toBe("by-a-foe");
  });

  it("is of opening a door, only right after it", () => {
    const opened: TacticalFact = { type: "doorOpened", doorId: "door", by: "tanneke" };
    expect(deathAfter([opened])?.kind).toBe("opened-the-door");
    expect(deathAfter([opened, round(2), round(3)])?.kind).toBe("by-a-foe");
    expect(deathAfter([{ ...opened, by: "hans" }])?.kind).toBe("by-a-foe");
  });

  it("is after felling several of them", () => {
    const [first, second] = [HOUND, { ...HOUND, id: "other hound" }];
    const fighters = [TANNEKE, HANS, IMP, first, second];
    expect(deathAfter([...felled(first.id, "tanneke"), ...felled(second.id, "tanneke")], { fighters })).toEqual({ kind: "felled-many", of: { count: 2 } });
    expect(deathAfter(felled(first.id, "tanneke"), { fighters })?.kind).toBe("by-a-foe");
  });

  it("is in the fight they began, or that began as they were seen, if it is that one they died in", () => {
    const began = (cause: Extract<TacticalFact, { type: "fightBegan" }>["cause"]): TacticalFact => ({ type: "fightBegan", cause, aware: ["imp"], places: [] });
    const [attacked, noticed] = [began({ type: "attacked", by: "tanneke", whom: "imp" }), began({ type: "noticed", by: "imp", whom: "tanneke" })];
    expect(deathAfter([attacked])?.kind).toBe("started-it");
    expect(deathAfter([noticed])?.kind).toBe("was-noticed");
    expect(deathAfter([attacked, { type: "fightEnded" }, began({ type: "noticed", by: "imp", whom: "hans" })])?.kind).toBe("by-a-foe");
  });

  it("is to somebody they had nearly beaten", () => {
    expect(deathAfter([...strike("tanneke", "imp", 2), { type: "hurt", fighterId: "imp", by: "tanneke", wounds: 1, how: "bleeding" }])?.kind).toBe("was-winning");
    expect(deathAfter(strike("tanneke", "imp", 3))).toEqual({ kind: "was-winning", of: { foe: "Imp" } });
    expect(deathAfter(strike("tanneke", "imp", 2))?.kind).toBe("by-a-foe");
  });

  it("is after missing every time, but not after one hit", () => {
    const misses = [1, 2, 3].flatMap(() => strike("tanneke", "imp", 0));
    expect(deathAfter(misses)).toEqual({ kind: "missed-all", of: { count: 3, foe: "Imp" } });
    expect(deathAfter([...misses, ...strike("tanneke", "imp", 1)])?.kind).toBe("by-a-foe");
  });

  it("is with enough of them right round, and not with some of them further off", () => {
    const [near, far] = [{ x: 10, z: 11 }, { x: 10, z: 15 }];
    const hounds = (...at: readonly { readonly x: number; readonly z: number }[]) => [TANNEKE, HANS, { ...IMP, at: near }, ...at.map((spot, index) => ({ ...HOUND, id: `hound ${index}`, at: spot }))];
    expect(deathAfter([], { fighters: hounds(near, near) })).toEqual({ kind: "surrounded", of: { count: 3 } });
    expect(deathAfter([], { fighters: hounds(near, far) })?.kind).toBe("by-a-foe");
  });

  it("is of a wound they went on fighting with", () => {
    expect(deathAfter([...strike("imp", "tanneke", 1), ...strike("tanneke", "imp", 1)])).toEqual({ kind: "only-a-scratch", of: { foe: "Imp" } });
    expect(deathAfter([...strike("tanneke", "imp", 1), ...strike("imp", "tanneke", 1)])?.kind).toBe("by-a-foe");
  });

  it("is as the last of all, or far ahead of the others, but neither for one who went alone", () => {
    expect(deathAfter(felled("hans", "hound"))?.kind).toBe("was-the-last");
    expect(deathAfter([], { fighters: [TANNEKE, { ...HANS, at: { x: 1, z: 18 } }, IMP] })?.kind).toBe("went-ahead");
    expect(deathAfter([], { fighters: [TANNEKE, IMP] })?.kind).toBe("by-a-foe");
  });

  it("is by one blow, of one who was unhurt", () => {
    expect(deathAfter([], {}, felled("tanneke", "imp"))?.kind).toBe("one-blow");
    // The wall a blow sent them into is no blow of its own, nor is bleeding for a while.
    const bled = (wounds: number): TacticalFact => ({ type: "hurt", fighterId: "tanneke", by: "imp", wounds, how: "bleeding" });
    expect(deathAfter([], {}, [...strike("imp", "tanneke", 1), bled(3), { type: "fighterDown", fighterId: "tanneke", by: "imp" }])?.kind).toBe("by-a-foe");
  });

  it("is by nobody in a battle ended by hand, and isn't told of anybody else", () => {
    const ended: readonly TacticalFact[] = [{ type: "endedByHand", injuries: {} }, { type: "fighterDown", fighterId: "tanneke", by: null }];
    expect(deathAfter([], {}, ended)?.kind).toBe("by-nobody");
    const opening: TacticalFact = { type: "battleOpened", battle: tacticalOf([], { battle: battleOf([TANNEKE, HANS, IMP]) }) };
    expect([...deathsIn({ sideId: "south", events: [opening, ...ended] }, ["hans"], WAYS_TO_DIE)]).toEqual([]);
  });
});

describe("the step that says how the dead died", () => {
  const ctx = context();
  const campaign = newCampaign(ctx);
  const [dead, hurt] = [fighterNamed(campaign, "Mother Geertruy"), fighterNamed(campaign, "Old Trui")];
  const course = { sideId: "south", events: [{ type: "battleOpened", battle: tacticalOf([], { battle: battleOf([fighterOf(dead.id, "south"), HANS, IMP]) }) } as const, ...felled(dead.id, "imp")] };
  const after = (more: Partial<Parameters<typeof stepContext>[2]>) => {
    const battle = { ...report(campaign, { fighters: [dead.id, hurt.id], takenOut: [dead.id, hurt.id] }), ...more };
    const injured = new InjuryStep(INJURY_TABLE, STANDARD_STATS).apply(stepContext(ctx, campaign, battle, new ScriptedRandom([d100(1), d100(100)])));
    return new DeathStep(WAYS_TO_DIE).apply(injured).aftermath.fighters;
  };

  it("tells it of whoever died, and not of whoever only fell", () => {
    expect(after({ course }).map(({ died, death }) => [died, death?.kind])).toEqual([[true, "one-blow"], [false, undefined]]);
  });

  it("says only that of a battle nobody saw", () => {
    expect(after({}).map(({ death }) => death?.kind)).toEqual([UNSEEN, undefined]);
  });
});
