import { describe, expect, it } from "vitest";
import { DataDrivenHomeRules } from "../../../src/rules/home/dataDrivenHomeRules";
import { InjuryHealing } from "../../../src/rules/standard/healing";
import { INJURY_TABLE, injuryForRoll } from "../../../src/rules/standard/injuries";
import { ExperienceRating, RATING_PER_FIGHTER } from "../../../src/rules/standard/rating";
import { MAX_FIGHTERS_IN_BATTLE, StandardMuster } from "../../../src/rules/standard/standardMuster";
import { standardRuleset } from "../../../src/rules/standard/standardRuleset";
import { LowerLevelsWhenUnpaid, PerBattleUpkeep } from "../../../src/rules/standard/upkeep";
import { HELLMOUTH_CAMP } from "../../../src/themes/lootingHell/home";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";
import { context, fighterNamed, newCampaign, updateFighter } from "../support/fixtures";

const homeRules = new DataDrivenHomeRules(HELLMOUTH_CAMP);
const state = newCampaign(context());

describe("injury table", () => {
  it.each([
    [1, "dead"],
    [12, "dead"],
    [13, "lost-eye"],
    [28, "smashed-leg"],
    [36, "mangled-hand"],
    [37, "cracked-skull"],
    [75, "deep-wounds"],
    [100, "full-recovery"],
  ])("a roll of %i gives %s", (roll, injury) => {
    expect(injuryForRoll(INJURY_TABLE, roll).id).toBe(injury);
  });

  it("refuses a roll past the table", () => {
    expect(() => injuryForRoll(INJURY_TABLE, 101)).toThrow();
  });
});

describe("per-battle upkeep", () => {
  it("charges the home's upkeep once for each battle played", () => {
    const home = { levels: { "gaping-jaw": 1, "bonesetters-tent": 1 } };
    const due = new PerBattleUpkeep().amountDue({ home, homeRules, battlesSinceUpkeep: 2 });
    expect(due).toBe((2 + 3) * 2);
  });
});

describe("lowering levels when upkeep goes unpaid", () => {
  const rule = new LowerLevelsWhenUnpaid();
  const dueFor = (home: { levels: Record<string, number> }) => homeRules.upkeep(home);

  it("pays in full when the funds allow", () => {
    const home = { levels: { "gaping-jaw": 2 } };
    expect(rule.settle({ funds: 10, home, homeRules, dueFor })).toEqual({ home, paid: 4, lowered: [] });
  });

  it("lowers the most expensive improvement first until the rest can be paid", () => {
    const home = { levels: { "gaping-jaw": 1, "bell-of-alarms": 1 } };
    const settled = rule.settle({ funds: 3, home, homeRules, dueFor });
    expect(settled).toEqual({ home: { levels: { "gaping-jaw": 1 } }, paid: 2, lowered: ["bell-of-alarms"] });
  });

  it("breaks ties by id and pays what it can when nothing is left to lower", () => {
    const home = { levels: { "bell-of-alarms": 1, "cauldron-forge": 3 } };
    expect(rule.settle({ funds: 0, home, homeRules, dueFor }).lowered).toEqual([
      "cauldron-forge",
      "bell-of-alarms",
      "cauldron-forge",
      "cauldron-forge",
    ]);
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
    expect(healing.baseCost({ ...matriarch, condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 } })).toBe(16);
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

  it("lets only ready fighters fight, up to the limit", () => {
    expect(muster.maxFighters).toBe(MAX_FIGHTERS_IN_BATTLE);
    expect(muster.isEligible(trui)).toBe(true);
    expect(muster.isEligible({ ...trui, condition: { kind: "recovering", injuryId: "x", battlesToMiss: 1 } })).toBe(false);
  });

  it("drafts the chosen fighters with abilities from the warband, the fighter and their gear", () => {
    const warband = { ...state.warband, fighters: [...state.warband.fighters, ringer] };
    const sick = updateFighter({ ...state, warband }, fighterNamed(state, "Mother Geertruy").id, {
      condition: { kind: "recovering", injuryId: "x", battlesToMiss: 1 },
    }).warband;
    const draft = muster.draft(sick, [trui.id, ringer.id, fighterNamed(state, "Mother Geertruy").id], MAD_MEGS_MOB, LOOTING_HELL.equipment);
    expect(draft.fighters.map((f) => f.id)).toEqual([trui.id, ringer.id]);
    expect(draft.fighters[0]?.equipment).toEqual([{ equipmentId: "ladle", fromImprovementId: null }]);
    expect(draft.abilities.map((a) => `${a.reference.id}/${a.source.kind}`)).toEqual([
      "riot/warband",
      "light-fingers/warband",
      "evil-eye/fighter",
      "mob-rush/fighter",
      "shrill-scolding/fighter",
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
      "experience",
      "underdog",
      "advancement",
      "loot",
    ]);
  });
});
