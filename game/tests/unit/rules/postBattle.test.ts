import { describe, expect, it } from "vitest";
import { ADVANCE_THRESHOLDS, AutomaticChoice, GROWTHS, StatBranches, ThresholdAdvancement } from "../../../src/rules/standard/advancement";
import { AdvancementStep } from "../../../src/rules/standard/postBattle/advancementStep";
import { MissionRewardStep } from "../../../src/rules/standard/postBattle/missionRewardStep";
import type { Fighter } from "../../../src/domain/model/fighter";
import type { MissionDefinition } from "../../../src/domain/model/mission";
import type { StatAdvance } from "../../../src/domain/model/aftermath";
import type { AdvanceChooser, AdvancementPath } from "../../../src/domain/rules/advancement";
import { ExperienceStep, STANDARD_EXPERIENCE } from "../../../src/rules/standard/postBattle/experienceStep";
import { InjuryStep } from "../../../src/rules/standard/postBattle/injuryStep";
import { LootStep } from "../../../src/rules/standard/postBattle/lootStep";
import { RecoveryStep } from "../../../src/rules/standard/postBattle/recoveryStep";
import { SuccessionStep } from "../../../src/rules/standard/postBattle/successionStep";
import { MostExperienced } from "../../../src/rules/standard/succession";
import { STANDARD_UNDERDOG, UnderdogStep } from "../../../src/rules/standard/postBattle/underdogStep";
import { INJURY_TABLE } from "../../../src/rules/standard/injuries";
import { FIGHT, ORDINARY_HUMAN, SHOOT, STANDARD_STATS, TOUGHNESS, WOUNDS } from "../../../src/rules/standard/stats";
import { ScriptedRandom, context, d100, fighterNamed, firstMission, newCampaign, report, stepContext, updateFighter, withLevels } from "../support/fixtures";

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

  it("brings a fighter who sat out one mission a mission closer to fighting", () => {
    const state = updateFighter(updateFighter(withLevels(base, {}), trui.id, { condition: recovering(1) }), matriarch.id, {
      condition: recovering(2),
    });
    const result = new RecoveryStep(ctx.ruleset.healing).apply(stepContext(ctx, state, report(state, { fighters: [] })));
    expect(result.campaign.warband.fighters.find((f) => f.id === trui.id)?.condition).toEqual({ kind: "ready" });
    expect(result.campaign.warband.fighters.find((f) => f.id === matriarch.id)?.condition).toEqual(recovering(1));
  });

  it("mends the wounded a mission faster with a field hospital", () => {
    const state = updateFighter(withLevels(base, { "bonesetters-tent": 1 }), matriarch.id, { condition: recovering(3) });
    const result = new RecoveryStep(ctx.ruleset.healing).apply(stepContext(ctx, state, report(state, { fighters: [] })));
    expect(result.campaign.warband.fighters.find((f) => f.id === matriarch.id)?.condition).toEqual(recovering(1));
  });

  it("mends as much a mission as the ruleset's healing says", () => {
    const state = updateFighter(withLevels(base, {}), matriarch.id, { condition: recovering(5) });
    const result = new RecoveryStep({ mendedPerMission: 3 }).apply(stepContext(ctx, state, report(state, { fighters: [] })));
    expect(result.campaign.warband.fighters.find((f) => f.id === matriarch.id)?.condition).toEqual(recovering(2));
  });

  it("leaves fighters who fought as they are", () => {
    const state = updateFighter(base, trui.id, { condition: recovering(1) });
    const result = new RecoveryStep(ctx.ruleset.healing).apply(stepContext(ctx, state, report(state, { fighters: [trui.id] })));
    expect(result.campaign.warband.fighters.find((f) => f.id === trui.id)?.condition).toEqual(recovering(1));
  });
});

describe("injury step", () => {
  const step = new InjuryStep(INJURY_TABLE, STANDARD_STATS);
  const injure = (roll: number, before = updateFighter(base, matriarch.id, { stats: { ...matriarch.stats, [TOUGHNESS.id]: ORDINARY_HUMAN[TOUGHNESS.id] ?? 0 } })) => step.apply(stepContext(ctx, before, report(before, { fighters: [matriarch.id, trui.id], takenOut: [matriarch.id] }), new ScriptedRandom([d100(roll)])));

  it("removes a fighter who dies", () => {
    const result = injure(5);
    expect(result.campaign.warband.fighters.some((f) => f.id === matriarch.id)).toBe(false);
    expect(result.aftermath.fighters[0]).toMatchObject({ fighterId: matriarch.id, injuryId: "dead", died: true });
  });

  it("keeps a lasting injury on the fighter's stats", () => {
    const result = injure(15);
    const hurt = result.campaign.warband.fighters.find((f) => f.id === matriarch.id);
    expect(hurt?.stats[SHOOT.id]).toBe((matriarch.stats[SHOOT.id] ?? 0) - 1);
    expect(hurt?.lastingInjuries).toEqual(["lost-eye"]);
  });

  it("lets the tough off more lightly for the same roll, and the frail less so", () => {
    const withToughness = (toughness: number) => updateFighter(base, matriarch.id, { stats: { ...matriarch.stats, [TOUGHNESS.id]: toughness } });
    const [frail, tough] = [TOUGHNESS.min, TOUGHNESS.max].map((toughness) => injure(10, withToughness(toughness)).aftermath.fighters[0]);
    expect([frail?.died, tough?.died]).toEqual([true, false]);
    expect(injure(1, withToughness(TOUGHNESS.min)).aftermath.fighters[0]?.died).toBe(true);
    expect(injure(100, withToughness(TOUGHNESS.max)).aftermath.fighters[0]?.injuryId).toBe("full-recovery");
  });

  it("makes a fighter miss missions, more for a worse wound", () => {
    const missed = (roll: number) => {
      const condition = injure(roll).campaign.warband.fighters.find((f) => f.id === matriarch.id)?.condition;
      return condition?.kind === "recovering" ? condition.battlesToMiss : 0;
    };
    expect(missed(70)).toBe(1);
    expect(missed(50)).toBe(2);
    expect(missed(40)).toBe(3);
  });

  it("rolls nothing for a fighter whose injury the battle has settled", () => {
    const fought = report(base, { fighters: [matriarch.id, trui.id], takenOut: [matriarch.id, trui.id] });
    const settled = { ...fought, fighters: fought.fighters.map((result) => (result.fighterId === matriarch.id ? { ...result, takenOut: { by: "a devil", injuryId: "smashed-leg" } } : result)) };
    const result = step.apply(stepContext(ctx, base, settled, new ScriptedRandom([d100(5)])));
    expect(result.aftermath.fighters.map(({ injuryId, died }) => [injuryId, died])).toEqual([["smashed-leg", false], ["dead", true]]);
    expect(result.campaign.warband.fighters.find((f) => f.id === matriarch.id)?.lastingInjuries).toEqual(["smashed-leg"]);
  });

  it("has everybody fit again after a mission that is to be got over, whatever the dice would have said, and only after one like that", () => {
    const fought = report(base, { fighters: [matriarch.id, trui.id], takenOut: [matriarch.id, trui.id] });
    const after = (fallenRecover: boolean) => step.apply({ ...stepContext(ctx, base, fought, new ScriptedRandom([d100(1), d100(1)])), mission: { ...ctx.theme.opening!, fallenRecover } });
    expect(after(true).campaign.warband.fighters).toEqual(base.warband.fighters);
    expect(after(true).aftermath.fighters.map(({ injuryId, died }) => [injuryId, died])).toEqual([["full-recovery", false], ["full-recovery", false]]);
    expect(after(false).aftermath.fighters.map(({ died }) => died)).toEqual([true, true]);
  });

  it("lets a lucky fighter walk it off, and rolls only for fighters taken out", () => {
    const result = injure(99, base);
    expect(result.campaign.warband.fighters.find((f) => f.id === matriarch.id)).toEqual(matriarch);
    expect(result.aftermath.fighters.map((f) => f.injuryId)).toEqual(["full-recovery", null]);
  });

  it("ignores fighters it does not know and refuses injuries to unknown stats", () => {
    const ghost = report(base, { fighters: ["ghost"], takenOut: ["ghost"] });
    expect(step.apply(stepContext(ctx, base, ghost)).campaign.warband).toEqual(base.warband);
    const broken = new InjuryStep([{ upTo: 100, injury: { id: "x", name: "X", outcome: { kind: "lasting", statId: "luck", amount: -1 } } }], STANDARD_STATS);
    expect(() => broken.apply(stepContext(ctx, base, report(base, { fighters: [matriarch.id], takenOut: [matriarch.id] })))).toThrow(/unknown stat/);
  });
});

describe("succession step", () => {
  const step = new SuccessionStep(new MostExperienced());
  const after = (state: typeof base) => step.apply(stepContext(ctx, state, report(state, { fighters: [] })));
  const without = (state: typeof base, ...ids: readonly string[]) => ({ ...state, warband: { ...state.warband, fighters: state.warband.fighters.filter((f) => !ids.includes(f.id)) } });
  const mayken = fighterNamed(base, "Fat Mayken");

  it("leaves a band alone while its leader lives", () => {
    const result = after(base);
    expect(result.campaign.warband).toEqual(base.warband);
    expect(result.aftermath.newLeaderId).toBeUndefined();
  });

  it("puts the most experienced fighter left in a dead leader's place, with the leader's abilities beside their own", () => {
    const result = after(without(updateFighter(base, mayken.id, { experience: 3 }), matriarch.id));
    const heir = result.campaign.warband.fighters.find((f) => f.id === mayken.id);
    expect(result.aftermath.newLeaderId).toBe(mayken.id);
    expect(heir).toMatchObject({ recruitId: mayken.recruitId, stats: mayken.stats, leadsAs: matriarch.recruitId });
    expect(heir?.abilities.map((ability) => ability.id)).toEqual([...new Set([...mayken.abilities, ...matriarch.abilities].map((ability) => ability.id))]);
    expect(result.campaign.warband.fighters.filter((f) => f.leadsAs !== undefined)).toHaveLength(1);
  });

  it("takes the one longest with the band among equals", () => {
    expect(after(without(base, matriarch.id)).aftermath.newLeaderId).toBe(trui.id);
  });

  it("keeps the new leader until they die too, then finds another", () => {
    const led = { ...base, warband: after(without(base, matriarch.id)).campaign.warband };
    expect(after(updateFighter(led, mayken.id, { experience: 9 })).aftermath.newLeaderId).toBeUndefined();
    expect(after(without(updateFighter(led, mayken.id, { experience: 9 }), trui.id)).aftermath.newLeaderId).toBe(mayken.id);
  });

  it("has nobody to choose in a band with no one left, and no place to fill in one that never had a leader", () => {
    expect(after({ ...base, warband: { ...base.warband, fighters: [] } }).aftermath.newLeaderId).toBeUndefined();
    const leaderless = context({ ...ctx.theme, warbandTypes: ctx.theme.warbandTypes.map((type) => ({ ...type, recruits: type.recruits.map((recruit) => ({ ...recruit, hireable: true })) })) });
    const battle = report(base, { fighters: [] });
    expect(step.apply(stepContext(leaderless, base, battle)).aftermath.newLeaderId).toBeUndefined();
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
    expect(result.campaign.warband.fighters.find((f) => f.id === matriarch.id)?.experience).toBe(1 + 1 + 2);
    expect(result.campaign.warband.fighters.find((f) => f.id === trui.id)?.experience).toBe(1);
    expect(result.aftermath.fighters.map((f) => f.experienceGained)).toEqual([4, 1]);
  });

  it("gives nothing to a fallen fighter of a losing warband", () => {
    const battle = report(base, { fighters: [matriarch.id], takenOut: [matriarch.id], winner: "them" });
    expect(step.apply(stepContext(ctx, base, battle)).campaign.warband).toEqual(base.warband);
  });
});

describe("underdog step", () => {
  const step = new UnderdogStep(STANDARD_UNDERDOG);

  it("pays the weaker warband in funds and experience", () => {
    const battle = report(base, { fighters: [matriarch.id], ownRating: 60, rivalRating: 90 });
    const result = step.apply(stepContext(ctx, base, battle));
    expect(result.campaign.funds).toBe(base.funds + 15);
    expect(result.aftermath.underdog).toEqual({ ratingGap: 30, funds: 15, experience: 1 });
    expect(result.aftermath.fundsGained).toBe(15);
    expect(result.campaign.warband.fighters.find((f) => f.id === matriarch.id)?.experience).toBe(1);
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
    expect(step.apply(stepContext(ctx, base, battle)).campaign.warband).toEqual(base.warband);
  });
});

describe("advancement step", () => {
  /** Offers the same two branches every time, and notes what each level-up offered. */
  const twoBranches = (offered: (readonly StatAdvance[])[] = []): AdvancementPath => ({
    options: () => {
      const options = [{ statId: "move", amount: 1 }, { statId: "toughness", amount: 1 }];
      offered.push(options);
      return options;
    },
  });
  /** Enough for every level there is. */
  const MOST = Math.max(...ADVANCE_THRESHOLDS);
  const takeLast: AdvanceChooser = { choose: (_fighter, options) => options[options.length - 1]! };
  const step = (path: AdvancementPath = twoBranches()) => new AdvancementStep(new ThresholdAdvancement({ id: "of these tests", thresholds: ADVANCE_THRESHOLDS, stats: STANDARD_STATS, path, chooser: takeLast }));

  it("levels a fighter up for each threshold crossed, taking the branch the chooser picks", () => {
    const offered: (readonly StatAdvance[])[] = [];
    const state = updateFighter(base, matriarch.id, { experience: MOST });
    const result = step(twoBranches(offered)).apply(stepContext(ctx, state, report(state, { fighters: [matriarch.id] })));
    const advanced = result.campaign.warband.fighters.find((f) => f.id === matriarch.id);
    expect(offered).toHaveLength(2);
    expect(advanced?.advances).toBe(2);
    expect(advanced?.stats["toughness"]).toBe((matriarch.stats["toughness"] ?? 0) + 2);
    expect(advanced?.stats["move"]).toBe(matriarch.stats["move"]);
    expect(result.aftermath.fighters[0]?.advances).toEqual([
      { statId: "toughness", amount: 1 },
      { statId: "toughness", amount: 1 },
    ]);
  });

  it("does nothing for advances already taken", () => {
    const state = updateFighter(base, matriarch.id, { experience: MOST, advances: ADVANCE_THRESHOLDS.length });
    expect(step().apply(stepContext(ctx, state, report(state))).campaign.warband).toEqual(state.warband);
  });

  it("keeps a raised stat within its limit", () => {
    const state = updateFighter(base, matriarch.id, { experience: MOST, stats: { ...matriarch.stats, toughness: 10 } });
    const result = step().apply(stepContext(ctx, state, report(state)));
    expect(result.campaign.warband.fighters.find((f) => f.id === matriarch.id)?.stats["toughness"]).toBe(10);
  });
});

describe("levels", () => {
  it("are three, the first one everybody's from the start", () => {
    const { advancement } = ctx.ruleset;
    const spans = [0, ...ADVANCE_THRESHOLDS].map((experience) => advancement.levelSpan(experience));
    expect(spans.map(({ begins }) => begins)).toEqual([0, ...ADVANCE_THRESHOLDS]);
    expect(spans.map(({ ends }) => ends)).toEqual([...ADVANCE_THRESHOLDS, null]);
    expect(spans).toHaveLength(3);
    expect(advancement.levelUps({ ...matriarch, experience: 10_000 }, new ScriptedRandom([0.5]))).toHaveLength(2);
  });
});

describe("level-up branches", () => {
  const branches = new StatBranches(GROWTHS, STANDARD_STATS);
  const offered = (fighter: Fighter) => new Set([0, 0.3, 0.6, 0.99].flatMap((first) => [0, 0.5, 0.99].flatMap((second) => branches.options(fighter, new ScriptedRandom([first, second])).map(({ statId }) => statId))));

  it("offers two different ways to grow, each with room", () => {
    const options = branches.options(matriarch, new ScriptedRandom([0, 0]));
    expect(new Set(options.map(({ statId }) => statId)).size).toBe(2);
    const stout = { ...matriarch, stats: { ...matriarch.stats, [WOUNDS.id]: WOUNDS.max, [TOUGHNESS.id]: TOUGHNESS.max } };
    expect([...offered(stout)]).not.toContain(WOUNDS.id);
    expect([...offered(stout)]).not.toContain(TOUGHNESS.id);
  });

  it("offers something still once there is room for nothing", () => {
    const full = { ...matriarch, stats: Object.fromEntries(STANDARD_STATS.map(({ id, max }) => [id, max])) };
    expect(branches.options(full, new ScriptedRandom([0, 0]))).toHaveLength(2);
  });

  it("teaches whoever shoots better than they fight to shoot, and everybody else to fight", () => {
    const archer = { ...matriarch, stats: { ...matriarch.stats, [SHOOT.id]: 6, [FIGHT.id]: 3 } };
    const brawler = { ...matriarch, stats: { ...matriarch.stats, [SHOOT.id]: 3, [FIGHT.id]: 6 } };
    expect([SHOOT.id, FIGHT.id].map((id) => offered(archer).has(id))).toEqual([true, false]);
    expect([SHOOT.id, FIGHT.id].map((id) => offered(brawler).has(id))).toEqual([false, true]);
  });

  it("takes one branch on its own for now", () => {
    const options = [{ statId: "move", amount: 1 }, { statId: "toughness", amount: 1 }];
    expect(new AutomaticChoice().choose(matriarch, options, new ScriptedRandom([0.99]))).toEqual({ statId: "toughness", amount: 1 });
    expect(new AutomaticChoice().choose(matriarch, options, new ScriptedRandom([0]))).toEqual({ statId: "move", amount: 1 });
  });
});

describe("mission reward step", () => {
  const step = new MissionRewardStep();
  const mission: MissionDefinition = { ...firstMission(ctx, base), reward: [{ lootId: "mammons-gold", min: 100, max: 160 }] };
  const reward = (state = base, winner: "us" | "them" = "us", random = new ScriptedRandom([0.99])) => step.apply(stepContext(ctx, state, report(state, { winner }), random, mission));

  it("pays a won mission's reward, rolled within its range, through home effects", () => {
    const most = reward();
    expect(most.campaign.funds).toBe(base.funds + 160);
    expect(most.aftermath.loot).toEqual([{ lootId: "mammons-gold", amount: 160, funds: 160, reward: true }]);
    expect(most.aftermath.fundsGained).toBe(160);
    expect(reward(base, "us", new ScriptedRandom([0])).campaign.funds).toBe(base.funds + 100);
    expect(reward(withLevels(base, { "fences-stall": 1 })).campaign.funds).toBe(base.funds + 192);
  });

  it("sells things a mission pays at their price, keeping none", () => {
    const chapel = ctx.missions.mission("burning-chapel")!;
    const result = step.apply(stepContext(ctx, base, report(base), new ScriptedRandom([0]), chapel));
    expect(result.campaign.warband.stash).toEqual(base.warband.stash);
    expect(result.aftermath.loot).toEqual([
      { lootId: "mammons-gold", amount: 150, funds: 150, reward: true },
      { lootId: "gilded-lead-cloak", amount: 1, funds: 120, reward: true },
    ]);
    expect(result.campaign.funds).toBe(base.funds + 150 + 120);
  });

  it("has the band keep a relic it is paid, sold to nobody, for as many as there are of it", () => {
    const pays = { ...mission, reward: [{ lootId: "toe-of-st-servatius", min: 1, max: 1 }] };
    const after = step.apply(stepContext(ctx, base, report(base), new ScriptedRandom([0]), pays));
    expect(after.aftermath).toMatchObject({ loot: [{ lootId: "toe-of-st-servatius", amount: 1, funds: 0, reward: true }], fundsGained: 0 });
    expect(after.events).toContainEqual({ type: "lootKept", lootId: "toe-of-st-servatius", amount: 1 });
    expect(after.campaign.funds).toBe(base.funds);
    expect(after.campaign.warband.stash).toEqual([{ lootId: "toe-of-st-servatius", amount: 1 }]);
    const again = step.apply(stepContext(ctx, after.campaign, report(base), new ScriptedRandom([0]), pays));
    expect(again.campaign.warband.stash).toEqual([{ lootId: "toe-of-st-servatius", amount: 2 }]);
  });

  it("pays only once what the mission was about is done too", () => {
    const after = (objectiveMet: boolean) => step.apply(stepContext(ctx, base, { ...report(base), objectiveMet }, new ScriptedRandom([0]), mission));
    expect(after(false).campaign.funds).toBe(base.funds);
    expect(after(false).aftermath.loot).toEqual([]);
    expect(after(true).campaign.funds).toBe(base.funds + 100);
  });

  it("pays nothing for a mission lost, drawn, or a battle with no mission", () => {
    expect(reward(base, "them").campaign.funds).toBe(base.funds);
    expect(step.apply(stepContext(ctx, base, report(base))).campaign.funds).toBe(base.funds);
  });
});

describe("loot step", () => {
  const step = new LootStep();

  it("turns currency into funds through home effects", () => {
    const state = withLevels(base, { "fences-stall": 1 });
    const battle = report(state, { loot: [{ lootId: "mammons-gold", amount: 50 }] });
    const result = step.apply(stepContext(ctx, state, battle));
    expect(result.campaign.funds).toBe(state.funds + 60);
    expect(result.aftermath.loot).toEqual([{ lootId: "mammons-gold", amount: 50, funds: 60 }]);
    expect(result.aftermath.fundsGained).toBe(60);
  });

  it("sells things found at their price through home effects, and leaves an old save's stash alone", () => {
    const state = { ...withLevels(base, { "fences-stall": 1 }), warband: { ...base.warband, stash: [{ lootId: "gilded-lead-cloak", amount: 1 }] } };
    const battle = report(state, {
      loot: [
        { lootId: "gilded-lead-cloak", amount: 2 },
        { lootId: "painting", amount: 1 },
      ],
    });
    const result = step.apply(stepContext(ctx, state, battle));
    expect(result.campaign.warband.stash).toEqual(state.warband.stash);
    // A fifth more at the fence's stall: 2 × 120 and 120.
    expect(result.aftermath.loot).toEqual([
      { lootId: "gilded-lead-cloak", amount: 2, funds: 288 },
      { lootId: "painting", amount: 1, funds: 144 },
    ]);
    expect(result.campaign.funds).toBe(state.funds + 288 + 144);
  });

  it("sells each thing carried out on a line of its own, with who carried it", () => {
    const items = [{ lootId: "painting", amount: 1, by: matriarch.id }, { lootId: "silver-chalice", amount: 1, by: trui.id }, { lootId: "painting", amount: 1, by: trui.id }];
    const { aftermath, campaign } = step.apply(stepContext(ctx, base, report(base, { loot: items })));
    expect(aftermath.loot).toEqual([{ ...items[0], funds: 120 }, { ...items[1], funds: 45 }, { ...items[2], funds: 120 }]);
    expect(campaign.funds).toBe(base.funds + 285);
  });

  it("ignores other warbands' loot and refuses unknown loot", () => {
    const battle = report(base, { loot: [{ lootId: "mammons-gold", amount: 5 }] });
    const theirs = { ...battle, loot: battle.loot.map((l) => ({ ...l, warbandId: "rival" })) };
    expect(step.apply(stepContext(ctx, base, theirs)).campaign.funds).toBe(base.funds);
    expect(() => step.apply(stepContext(ctx, base, report(base, { loot: [{ lootId: "soul", amount: 1 }] })))).toThrow(/Unknown loot/);
  });
});
