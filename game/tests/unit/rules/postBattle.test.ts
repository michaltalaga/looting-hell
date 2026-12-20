import { describe, expect, it } from "vitest";
import { ADVANCE_THRESHOLDS, AdvancementStep } from "../../../src/rules/standard/postBattle/advancementStep";
import { ExperienceStep, STANDARD_EXPERIENCE } from "../../../src/rules/standard/postBattle/experienceStep";
import { InjuryStep } from "../../../src/rules/standard/postBattle/injuryStep";
import { LootStep } from "../../../src/rules/standard/postBattle/lootStep";
import { RecoveryStep } from "../../../src/rules/standard/postBattle/recoveryStep";
import { STANDARD_UNDERDOG, UnderdogStep } from "../../../src/rules/standard/postBattle/underdogStep";
import { INJURY_TABLE } from "../../../src/rules/standard/injuries";
import { ADVANCEABLE_STATS, STANDARD_STATS } from "../../../src/rules/standard/stats";
import { ScriptedRandom, context, d100, fighterNamed, newCampaign, report, stepContext, updateFighter, withLevels } from "../support/fixtures";

const ctx = context();
const base = newCampaign(ctx);
const matriarch = fighterNamed(base, "Mother Geertruy");
const trui = fighterNamed(base, "Old Trui");

describe("recovery step", () => {
  const recovering = (battles: number) => ({
    kind: "recovering" as const,
    injuryId: "cracked-skull",
    battlesToMiss: battles,
  });

  it("brings a fighter who sat out one battle closer to fighting", () => {
    const state = updateFighter(updateFighter(base, trui.id, { condition: recovering(1) }), matriarch.id, {
      condition: recovering(2),
    });
    const result = new RecoveryStep().apply(stepContext(ctx, state, report(state, { fighters: [] })));
    expect(result.warband.fighters.find((f) => f.id === trui.id)?.condition).toEqual({ kind: "ready" });
    expect(result.warband.fighters.find((f) => f.id === matriarch.id)?.condition).toEqual(recovering(1));
  });

  it("leaves fighters who fought as they are", () => {
    const state = updateFighter(base, trui.id, { condition: recovering(1) });
    const result = new RecoveryStep().apply(stepContext(ctx, state, report(state, { fighters: [trui.id] })));
    expect(result.warband.fighters.find((f) => f.id === trui.id)?.condition).toEqual(recovering(1));
  });
});

describe("injury step", () => {
  const step = new InjuryStep(INJURY_TABLE, STANDARD_STATS);
  const injure = (roll: number) => step.apply(stepContext(ctx, base, report(base, { fighters: [matriarch.id, trui.id], takenOut: [matriarch.id] }), new ScriptedRandom([d100(roll)])));

  it("removes a fighter who dies", () => {
    const result = injure(5);
    expect(result.warband.fighters.some((f) => f.id === matriarch.id)).toBe(false);
    expect(result.aftermath.fighters[0]).toMatchObject({ fighterId: matriarch.id, injuryId: "dead", died: true });
  });

  it("keeps a lasting injury on the fighter's stats", () => {
    const result = injure(15);
    const hurt = result.warband.fighters.find((f) => f.id === matriarch.id);
    expect(hurt?.stats["toughness"]).toBe((matriarch.stats["toughness"] ?? 0) - 1);
    expect(hurt?.lastingInjuries).toEqual(["lost-eye"]);
  });

  it("makes a fighter miss battles", () => {
    const result = injure(50);
    expect(result.warband.fighters.find((f) => f.id === matriarch.id)?.condition).toEqual({
      kind: "recovering",
      injuryId: "cracked-skull",
      battlesToMiss: 1,
    });
  });

  it("lets a lucky fighter walk it off, and rolls only for fighters taken out", () => {
    const result = injure(99);
    expect(result.warband.fighters.find((f) => f.id === matriarch.id)).toEqual(matriarch);
    expect(result.aftermath.fighters.map((f) => f.injuryId)).toEqual(["full-recovery", null]);
  });

  it("ignores fighters it does not know and refuses injuries to unknown stats", () => {
    const ghost = report(base, { fighters: ["ghost"], takenOut: ["ghost"] });
    expect(step.apply(stepContext(ctx, base, ghost)).warband).toEqual(base.warband);
    const broken = new InjuryStep([{ upTo: 100, injury: { id: "x", name: "X", outcome: { kind: "lasting", statId: "luck", amount: -1 } } }], STANDARD_STATS);
    expect(() => broken.apply(stepContext(ctx, base, report(base, { fighters: [matriarch.id], takenOut: [matriarch.id] })))).toThrow(/unknown stat/);
  });
});

describe("experience step", () => {
  const step = new ExperienceStep(STANDARD_EXPERIENCE);

  it("rewards surviving, winning and actions", () => {
    const battle = report(base, {
      fighters: [matriarch.id, trui.id],
      takenOut: [trui.id],
      actions: [
        { fighterId: matriarch.id, kind: "takedown", count: 2 },
        { fighterId: matriarch.id, kind: "shouted", count: 3 },
      ],
    });
    const result = step.apply(stepContext(ctx, base, battle));
    expect(result.warband.fighters.find((f) => f.id === matriarch.id)?.experience).toBe(1 + 1 + 2);
    expect(result.warband.fighters.find((f) => f.id === trui.id)?.experience).toBe(1);
    expect(result.aftermath.fighters.map((f) => f.experienceGained)).toEqual([4, 1]);
  });

  it("gives nothing to a fallen fighter of a losing warband", () => {
    const battle = report(base, { fighters: [matriarch.id], takenOut: [matriarch.id], winner: "them" });
    expect(step.apply(stepContext(ctx, base, battle)).warband).toEqual(base.warband);
  });
});

describe("underdog step", () => {
  const step = new UnderdogStep(STANDARD_UNDERDOG);

  it("pays the weaker warband in funds and experience", () => {
    const battle = report(base, { fighters: [matriarch.id], ownRating: 60, rivalRating: 90 });
    const result = step.apply(stepContext(ctx, base, battle));
    expect(result.funds).toBe(base.funds + 15);
    expect(result.aftermath.underdog).toEqual({ ratingGap: 30, funds: 15, experience: 1 });
    expect(result.aftermath.fundsGained).toBe(15);
    expect(result.warband.fighters.find((f) => f.id === matriarch.id)?.experience).toBe(1);
  });

  it("caps the bonus", () => {
    const battle = report(base, { fighters: [matriarch.id], ownRating: 10, rivalRating: 500 });
    expect(step.apply(stepContext(ctx, base, battle)).aftermath.underdog?.funds).toBe(STANDARD_UNDERDOG.maximumFunds);
  });

  it("gives nothing when the gap is small or the warband is not in the report", () => {
    const close = report(base, { fighters: [matriarch.id], ownRating: 60, rivalRating: 79 });
    expect(step.apply(stepContext(ctx, base, close)).aftermath.underdog).toBeNull();
    const absent = { ...close, participants: close.participants.slice(1).map((p) => ({ ...p, rating: 999 })) };
    expect(step.apply(stepContext(ctx, base, absent)).aftermath.underdog).toBeNull();
  });

  it("skips fighters who are no longer in the warband", () => {
    const battle = report(base, { fighters: ["ghost"], ownRating: 0, rivalRating: 100 });
    expect(step.apply(stepContext(ctx, base, battle)).warband).toEqual(base.warband);
  });
});

describe("advancement step", () => {
  const step = new AdvancementStep(ADVANCE_THRESHOLDS, ADVANCEABLE_STATS);

  it("raises a stat for each threshold crossed", () => {
    const state = updateFighter(base, matriarch.id, { experience: 5 });
    const result = step.apply(stepContext(ctx, state, report(state, { fighters: [matriarch.id] }), new ScriptedRandom([0, 0.5])));
    const advanced = result.warband.fighters.find((f) => f.id === matriarch.id);
    expect(advanced?.advances).toBe(2);
    expect(advanced?.stats["move"]).toBe((matriarch.stats["move"] ?? 0) + 1);
    expect(advanced?.stats["toughness"]).toBe((matriarch.stats["toughness"] ?? 0) + 1);
    expect(result.aftermath.fighters[0]?.advances).toEqual([
      { statId: "move", amount: 1 },
      { statId: "toughness", amount: 1 },
    ]);
  });

  it("does nothing for advances already taken", () => {
    const state = updateFighter(base, matriarch.id, { experience: 5, advances: 2 });
    expect(step.apply(stepContext(ctx, state, report(state))).warband).toEqual(state.warband);
  });

  it("chooses only stats with room to grow, and any stat once all are full", () => {
    const capped = { move: 8, toughness: 10, wounds: 19, size: 2 };
    const state = updateFighter(base, matriarch.id, { experience: 2, stats: capped });
    const result = step.apply(stepContext(ctx, state, report(state), new ScriptedRandom([0.99])));
    expect(result.warband.fighters.find((f) => f.id === matriarch.id)?.stats["wounds"]).toBe(20);
    const full = updateFighter(base, matriarch.id, { experience: 2, stats: { ...capped, wounds: 20 } });
    const still = step.apply(stepContext(ctx, full, report(full), new ScriptedRandom([0])));
    expect(still.warband.fighters.find((f) => f.id === matriarch.id)?.advances).toBe(1);
  });
});

describe("loot step", () => {
  const step = new LootStep();

  it("turns currency into funds through home effects", () => {
    const state = withLevels(base, { "fences-stall": 1 });
    const battle = report(state, { loot: [{ lootId: "mammons-gold", amount: 50 }] });
    const result = step.apply(stepContext(ctx, state, battle));
    expect(result.funds).toBe(state.funds + 60);
    expect(result.aftermath.loot).toEqual([{ lootId: "mammons-gold", amount: 50, funds: 60 }]);
    expect(result.aftermath.fundsGained).toBe(60);
  });

  it("stashes items, stacking the same item", () => {
    const state = { ...base, warband: { ...base.warband, stash: [{ lootId: "gilded-lead-cloak", amount: 1 }] } };
    const battle = report(state, {
      loot: [
        { lootId: "gilded-lead-cloak", amount: 1 },
        { lootId: "toe-of-st-servatius", amount: 1 },
      ],
    });
    const result = step.apply(stepContext(ctx, state, battle));
    expect(result.warband.stash).toEqual([
      { lootId: "gilded-lead-cloak", amount: 2 },
      { lootId: "toe-of-st-servatius", amount: 1 },
    ]);
    expect(result.funds).toBe(state.funds);
  });

  it("ignores other warbands' loot and refuses unknown loot", () => {
    const battle = report(base, { loot: [{ lootId: "mammons-gold", amount: 5 }] });
    const theirs = { ...battle, loot: battle.loot.map((l) => ({ ...l, warbandId: "rival" })) };
    expect(step.apply(stepContext(ctx, base, theirs)).funds).toBe(base.funds);
    expect(() => step.apply(stepContext(ctx, base, report(base, { loot: [{ lootId: "soul", amount: 1 }] })))).toThrow(/Unknown loot/);
  });
});
