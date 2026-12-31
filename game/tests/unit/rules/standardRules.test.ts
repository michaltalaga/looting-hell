import { describe, expect, it } from "vitest";
import { DataDrivenHomeRules } from "../../../src/rules/home/dataDrivenHomeRules";
import { InjuryHealing } from "../../../src/rules/standard/healing";
import { INJURY_TABLE, injuryForRoll } from "../../../src/rules/standard/injuries";
import { ExperienceRating, RATING_PER_FIGHTER } from "../../../src/rules/standard/rating";
import { StandardMuster } from "../../../src/rules/standard/standardMuster";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset";
import { LowerLevelsWhenUnpaid, OweWhatIsUnpaid, PerMissionUpkeep } from "../../../src/rules/standard/upkeep";
import { HELLMOUTH_CAMP } from "../../../src/themes/lootingHell/home";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";
import { context, fighterNamed, newCampaign, updateFighter } from "../support/fixtures";

const homeRules = new DataDrivenHomeRules(HELLMOUTH_CAMP);
const state = newCampaign(context());

describe("injury table", () => {
  it("keeps the wounded out longer the worse the wound", () => {
    const missions = (id: string) => {
      const outcome = INJURY_TABLE.find((entry) => entry.injury.id === id)?.injury.outcome;
      return outcome?.kind === "missBattles" ? outcome.battles : 0;
    };
    expect(missions("battered")).toBe(1);
    expect(missions("deep-wounds")).toBeGreaterThan(missions("battered"));
    expect(missions("cracked-skull")).toBeGreaterThan(missions("deep-wounds"));
  });

  it.each([
    [1, "dead"],
    [12, "dead"],
    [13, "lost-eye"],
    [28, "smashed-leg"],
    [36, "mangled-hand"],
    [37, "cracked-skull"],
    [47, "deep-wounds"],
    [61, "battered"],
    [79, "full-recovery"],
    [100, "full-recovery"],
  ])("a roll of %i gives %s", (roll, injury) => {
    expect(injuryForRoll(INJURY_TABLE, roll).id).toBe(injury);
  });

  it("refuses a roll past the table", () => {
    expect(() => injuryForRoll(INJURY_TABLE, 101)).toThrow();
  });
});

describe("per-mission upkeep", () => {
  const fighters = state.warband.fighters;
  const wageOf = () => ({ camp: 1, mission: 5 });

  it("charges the buildings' upkeep and every fighter's wage once for each mission", () => {
    const home = { levels: { "gaping-jaw": 1, "bonesetters-tent": 1 } };
    const bill = new PerMissionUpkeep().bill({ home, homeRules, missions: 2, fighters, sent: [], wageOf });
    expect(bill).toEqual({ buildings: (8 + 12) * 2, wages: fighters.length * 2 });
  });

  it("pays those who went at the mission's wage, the rest at the camp's", () => {
    const sent = fighters.slice(0, 2).map((fighter) => fighter.id);
    const bill = new PerMissionUpkeep().bill({ home: { levels: {} }, homeRules, missions: 1, fighters, sent, wageOf });
    expect(bill).toEqual({ buildings: 0, wages: 2 * 5 + (fighters.length - 2) * 1 });
  });
});

describe("wages the coffer can't pay", () => {
  const rule = new OweWhatIsUnpaid();
  const due = [
    { fighterId: "a", amount: 10 },
    { fighterId: "b", amount: 15 },
    { fighterId: "c", amount: 0 },
    { fighterId: "d", amount: 5 },
  ];

  it("pays everyone when the funds allow", () => {
    expect(rule.pay(100, due)).toEqual({ paid: 30, owed: new Map() });
  });

  it("pays in roster order as far as the funds go, and owes the rest to each fighter", () => {
    expect(rule.pay(12, due)).toEqual({ paid: 12, owed: new Map([["b", 13], ["d", 5]]) });
  });

  it("owes everything from an empty or overdrawn coffer", () => {
    expect(rule.pay(0, due).owed).toEqual(new Map([["a", 10], ["b", 15], ["d", 5]]));
    expect(rule.pay(-4, due)).toEqual({ paid: 0, owed: new Map([["a", 10], ["b", 15], ["d", 5]]) });
  });
});

describe("lowering levels when upkeep goes unpaid", () => {
  const rule = new LowerLevelsWhenUnpaid();
  const dueFor = (home: { levels: Record<string, number> }) => homeRules.upkeep(home);

  it("pays in full when the funds allow", () => {
    const home = { levels: { "gaping-jaw": 2 } };
    expect(rule.settle({ funds: 20, home, homeRules, dueFor })).toEqual({ home, paid: 16, lowered: [] });
  });

  it("lowers the most expensive improvement first until the rest can be paid", () => {
    const home = { levels: { "gaping-jaw": 1, "bell-of-alarms": 1 } };
    const settled = rule.settle({ funds: 10, home, homeRules, dueFor });
    expect(settled).toEqual({ home: { levels: { "gaping-jaw": 1 } }, paid: 8, lowered: ["bell-of-alarms"] });
  });

  it("breaks ties by id and pays what it can when nothing is left to lower", () => {
    const home = { levels: { "gaping-jaw": 1, "fences-stall": 1 } };
    expect(rule.settle({ funds: 0, home, homeRules, dueFor }).lowered).toEqual(["fences-stall", "gaping-jaw"]);
    const greedy = () => 100;
    expect(rule.settle({ funds: 7, home: { levels: {} }, homeRules, dueFor: greedy })).toEqual({
      home: { levels: {} },
      paid: 7,
      lowered: [],
    });
  });
});

describe("healing and rating", () => {
  const healing = new InjuryHealing(INJURY_TABLE.map((entry) => entry.injury));
  const matriarch = fighterNamed(state, "Mother Geertruy");

  it("prices healing from the injury", () => {
    expect(healing.baseCost(matriarch)).toBeNull();
    expect(healing.baseCost({ ...matriarch, condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 } })).toBe(50);
    expect(healing.baseCost({ ...matriarch, condition: { kind: "recovering", injuryId: "lost-eye", battlesToMiss: 1 } })).toBeNull();
  });

  it("rates a warband by fighters and experience", () => {
    expect(new ExperienceRating().rate([matriarch, { ...matriarch, experience: 7 }])).toBe(RATING_PER_FIGHTER * 2 + 7);
  });
});

describe("standard muster", () => {
  const muster = new StandardMuster();
  const trui = fighterNamed(state, "Old Trui");
  const ringer = { ...trui, id: "ringer", recruitId: "ringer", equipment: ["handbell", "unknown-gear"], abilities: [] };

  it("lets only ready fighters fight", () => {
    expect(muster.isEligible(trui)).toBe(true);
    expect(muster.isEligible({ ...trui, condition: { kind: "recovering", injuryId: "x", battlesToMiss: 1 } })).toBe(false);
  });

  it("drafts the chosen fighters with abilities from the warband, the fighter, as many as their level brings, and their gear", () => {
    const warband = { ...state.warband, fighters: [...state.warband.fighters.map((fighter) => (fighter.id === trui.id ? { ...fighter, advances: 1 } : fighter)), ringer] };
    const sick = updateFighter({ ...state, warband }, fighterNamed(state, "Mother Geertruy").id, {
      condition: { kind: "recovering", injuryId: "x", battlesToMiss: 1 },
    }).warband;
    const draft = muster.draft(sick, [trui.id, ringer.id, fighterNamed(state, "Mother Geertruy").id], MAD_MEGS_MOB, LOOTING_HELL.equipment);
    expect(draft.fighters.map((f) => f.id)).toEqual([trui.id, ringer.id]);
    expect(draft.fighters[0]?.equipment).toEqual([{ equipmentId: "ladle", fromImprovementId: null }]);
    expect(draft.abilities.map((a) => `${a.reference.id}/${a.source.kind}`)).toEqual([
      "riot/warband",
      "light-fingers/warband",
      "on-the-knuckles/fighter",
      "ring-the-bell/equipment",
    ]);
    expect(draft.abilities.at(-1)?.reference.scope).toEqual({ kind: "fighters", fighterIds: ["ringer"] });
  });
});

describe("standard ruleset", () => {
  it("runs the post-battle steps in the documented order", () => {
    expect(standardRuleset().postBattle.map((step) => step.id)).toEqual([
      "recovery",
      "injuries",
      "deaths",
      "experience",
      "underdog",
      "advancement",
      "succession",
      "loot",
      "missionReward",
      "rescue",
      "mixUp",
    ]);
  });
});
