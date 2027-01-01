import { describe, expect, it } from "vitest";
import { applyEvent } from "../../../src/domain/applyEvent";
import { accepted } from "../../../src/application/commands/command";
import type { Command } from "../../../src/application/commands/command";
import { nameForHire, newFighter } from "../../../src/application/fighterFactory";
import { createCampaign } from "../../../src/application/newCampaign";
import { chosenMission, encounterOf, healCost, hireCost, intelLevel, missionsOffered, previewMuster, upkeepBill, wagesDue } from "../../../src/application/queries";
import type { BattleReport } from "../../../src/domain/contracts/battleReport";
import { reportProblem } from "../../../src/application/reportCheck";
import { warbandTypeOf } from "../../../src/application/campaignContext";
import { joinedBy } from "../../../src/domain/model/warband";
import { ADVANCE_THRESHOLDS } from "../../../src/rules/standard/advancement";
import { READY_BAND } from "../../../src/rules/starts/bandStarts";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { LANDSKNECHTS } from "../../../src/themes/lootingHell/landsknechts";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";
import { ScriptedRandom, attempt, context, d100, fighterNamed, firstMission, inPhase, mustered, needing, newCampaign, refusalOf, report, run, updateFighter, withFunds, withLevels } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const TOE = "toe-of-st-servatius";
const withToe: typeof camp = { ...camp, warband: { ...camp.warband, stash: [{ lootId: TOE, amount: 1 }] } };
const matriarch = fighterNamed(camp, "Mother Geertruy");
const recovering = { kind: "recovering" as const, injuryId: "cracked-skull", battlesToMiss: 1 };
const rioterCost = MAD_MEGS_MOB.recruits.find((recruit) => recruit.id === "rioter")!.cost;
const owing = (state: typeof camp, amount: number) => updateFighter(state, fighterNamed(state, "Neel Ladle").id, { owed: amount });

describe("a new campaign", () => {
  it("starts at home with the starting roster and funds, and nobody in the camp but for what stands there", () => {
    const camp = createCampaign(ctx, MAD_MEGS_MOB.id, READY_BAND);
    expect(camp.phase).toBe("camp");
    expect(camp.funds).toBe(500);
    expect(camp.ledger).toEqual({ opening: 500, entries: [] });
    expect(camp.warband.fighters.map((f) => f.name)).toEqual(MAD_MEGS_MOB.startingRoster.map((s) => s.name));
    expect(new Set(camp.warband.fighters.map((f) => f.id)).size).toBe(MAD_MEGS_MOB.startingRoster.length);
    expect(camp.home).toEqual({ levels: { "bonesetters-tent": 1 }, growth: { here: ["bonesetters-tent"], site: 0 } });
    expect(camp.missionId).toBeNull();
  });

  it("takes each warband's own starting funds and buildings from its type, and the theme's funds where it names none", () => {
    const company = createCampaign(ctx, LANDSKNECHTS.id, READY_BAND);
    expect(company.funds).toBe(LANDSKNECHTS.startingFunds);
    expect(company.funds).not.toBe(camp.funds);
    const plain = { ...ctx, theme: { ...ctx.theme, warbandTypes: [{ ...MAD_MEGS_MOB, startingFunds: undefined, startingBuildings: undefined }] } };
    const bare = createCampaign(plain, MAD_MEGS_MOB.id, READY_BAND);
    expect(bare.funds).toBe(ctx.theme.startingFunds);
    expect(bare.home.levels).toEqual({});
  });

  it("refuses an unknown warband type or a broken starting roster", () => {
    expect(() => createCampaign(ctx, "nobody", READY_BAND)).toThrow(/no warband type/);
    const broken = {
      ...ctx.theme,
      warbandTypes: [{ ...MAD_MEGS_MOB, startingRoster: [{ recruitId: "ghost", name: "G" }] }],
    };
    expect(() => createCampaign({ ...ctx, theme: broken }, MAD_MEGS_MOB.id, READY_BAND)).toThrow(/unknown recruit/);
  });
});

describe("hire", () => {
  it("adds a fighter, pays and notes it in the ledger", () => {
    const outcome = attempt(camp, { type: "hire", recruitId: "rioter" }, ctx);
    if (!outcome.ok) throw new Error("refused");
    const hired = outcome.state.warband.fighters.at(-1);
    expect(hired).toMatchObject({ name: "Grietje", recruitId: "rioter", experience: 0 });
    expect(outcome.state.funds).toBe(500 - rioterCost);
    expect(outcome.state.ledger.entries).toEqual([{ kind: "hire", subjectId: hired?.id, amount: -rioterCost }]);
    expect(outcome.events).toEqual([{ type: "fighterHired", fighter: hired }, { type: "fundsSpent", amount: rioterCost, reason: "hire", subjectId: hired?.id }]);
  });

  it("charges less with a tavern", () => {
    const state = run(withLevels(camp, { "gaping-jaw": 1 }), { type: "hire", recruitId: "rioter" }, ctx);
    expect(state.funds).toBe(500 - (rioterCost - 10));
  });

  it("refuses the wrong phase, a leader and short funds", () => {
    expect(refusalOf(attempt(inPhase(camp, "muster"), { type: "hire", recruitId: "rioter" }, ctx)).code).toBe("wrongPhase");
    expect(refusalOf(attempt(camp, { type: "hire", recruitId: "leader" }, ctx))).toEqual({
      code: "notHireable",
      recruitId: "leader",
    });
    expect(refusalOf(attempt(camp, { type: "hire", recruitId: "ghost" }, ctx)).code).toBe("notHireable");
    expect(refusalOf(attempt(withFunds(camp, 10), { type: "hire", recruitId: "rioter" }, ctx))).toEqual({
      code: "insufficientFunds",
      cost: rioterCost,
      balance: 10,
    });
  });

  it("refuses once every place in the camp is taken, and a tavern makes room for more", () => {
    const hireRioters = (state: typeof camp, count: number) => Array.from({ length: count }).reduce<typeof camp>((band) => run(band, { type: "hire", recruitId: "rioter" }, ctx), state);
    const full = hireRioters(withFunds(camp, 1000), MAD_MEGS_MOB.baseCapacity - camp.warband.fighters.length);
    expect(full.warband.fighters).toHaveLength(MAD_MEGS_MOB.baseCapacity);
    expect(refusalOf(attempt(full, { type: "hire", recruitId: "rioter" }, ctx))).toEqual({ code: "rosterFull", capacity: MAD_MEGS_MOB.baseCapacity });
    const roomier = hireRioters(withLevels(full, { "gaping-jaw": 1 }), 2);
    expect(roomier.warband.fighters).toHaveLength(MAD_MEGS_MOB.baseCapacity + 2);
    expect(refusalOf(attempt(roomier, { type: "hire", recruitId: "rioter" }, ctx)).code).toBe("rosterFull");
  });

  it("refuses while any fighter is owed wages", () => {
    expect(refusalOf(attempt(owing(camp, 7), { type: "hire", recruitId: "rioter" }, ctx))).toEqual({ code: "wagesOwed", amount: 7 });
  });
});

describe("heal", () => {
  const hurt = updateFighter(camp, matriarch.id, { condition: recovering });

  it("pays to make a recovering fighter ready", () => {
    const outcome = attempt(hurt, { type: "heal", fighterId: matriarch.id }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(fighterNamed(outcome.state, "Mother Geertruy").condition).toEqual({ kind: "ready" });
    expect(outcome.state.funds).toBe(500 - 75);
    expect(outcome.events).toEqual([{ type: "fighterHealed", fighterId: matriarch.id }, { type: "fundsSpent", amount: 75, reason: "heal", subjectId: matriarch.id }]);
  });

  it("charges less with a field hospital's second level", () => {
    expect(run(withLevels(hurt, { "bonesetters-tent": 2 }), { type: "heal", fighterId: matriarch.id }, ctx).funds).toBe(500 - 37);
  });

  it("refuses the wrong phase, an unknown or healthy fighter, an unhealable injury and short funds", () => {
    expect(refusalOf(attempt(inPhase(hurt, "muster"), { type: "heal", fighterId: matriarch.id }, ctx)).code).toBe("wrongPhase");
    expect(refusalOf(attempt(hurt, { type: "heal", fighterId: "ghost" }, ctx)).code).toBe("unknownFighter");
    expect(refusalOf(attempt(camp, { type: "heal", fighterId: matriarch.id }, ctx)).code).toBe("notRecovering");
    const cursed = updateFighter(camp, matriarch.id, { condition: { ...recovering, injuryId: "curse" } });
    expect(refusalOf(attempt(cursed, { type: "heal", fighterId: matriarch.id }, ctx)).code).toBe("notHealable");
    expect(refusalOf(attempt(withFunds(hurt, 5), { type: "heal", fighterId: matriarch.id }, ctx)).code).toBe("insufficientFunds");
  });
});

describe("raise", () => {
  it("builds an improvement, pays and announces the level", () => {
    const outcome = attempt(camp, { type: "raise", improvementId: "gaping-jaw" }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.state.home).toEqual({ levels: { "bonesetters-tent": 1, "gaping-jaw": 1 } });
    expect(outcome.state.funds).toBe(340);
    expect(outcome.state.ledger.entries).toEqual([{ kind: "raise", subjectId: "gaping-jaw", amount: -160 }]);
    expect(outcome.events).toEqual([
      { type: "improvementRaised", improvementId: "gaping-jaw", level: 1, missionsToBuild: 0 },
      { type: "fundsSpent", amount: 160, reason: "raise", subjectId: "gaping-jaw" },
    ]);
  });

  it("refuses the wrong phase, the home's own refusals and short funds", () => {
    expect(refusalOf(attempt(inPhase(camp, "aftermath"), { type: "raise", improvementId: "gaping-jaw" }, ctx)).code).toBe("wrongPhase");
    const strict = context(needing("reliquary", { improvementId: "cauldron-forge", level: 2 }));
    expect(refusalOf(attempt(camp, { type: "raise", improvementId: "reliquary" }, strict)).code).toBe("prerequisite");
    expect(refusalOf(attempt(withLevels(camp, { "bell-of-alarms": 2 }), { type: "raise", improvementId: "bell-of-alarms" }, ctx)).code).toBe("maxLevel");
    expect(refusalOf(attempt(withFunds(camp, 0), { type: "raise", improvementId: "gaping-jaw" }, ctx)).code).toBe("insufficientFunds");
    expect(refusalOf(attempt(owing(camp, 7), { type: "raise", improvementId: "gaping-jaw" }, ctx))).toEqual({ code: "wagesOwed", amount: 7 });
  });

  it("refuses another warband's own building, but lets every warband raise a shared one", () => {
    expect(refusalOf(attempt(camp, { type: "raise", improvementId: "sutlers-wagon" }, ctx)).code).toBe("unknownImprovement");
    const company = createCampaign(ctx, LANDSKNECHTS.id, READY_BAND);
    expect(run(company, { type: "raise", improvementId: "sutlers-wagon" }, ctx).home.levels["sutlers-wagon"]).toBe(1);
    expect(refusalOf(attempt(company, { type: "raise", improvementId: "gaping-jaw" }, ctx)).code).toBe("unknownImprovement");
    expect(run(company, { type: "raise", improvementId: "bell-of-alarms" }, ctx).home.levels["bell-of-alarms"]).toBe(1);
  });

  it("refuses when the home offers no next level without saying why", () => {
    const rules = ctx.homeRulesFor(MAD_MEGS_MOB.id);
    const silent = { ...ctx, homeRulesFor: () => ({ ...rules, check: () => ({ nextLevel: null, refusals: [] }) }) };
    expect(refusalOf(attempt(camp, { type: "raise", improvementId: "gaping-jaw" }, silent))).toEqual({
      code: "maxLevel",
    });
  });
});

describe("tearDown", () => {
  const tearDown = (state: typeof camp, improvementId: string) => attempt(state, { type: "tearDown", improvementId }, ctx);

  it("takes every level of an improvement away, one still being built too, and sells what is left", () => {
    const raised = { ...camp, home: { levels: { "bonesetters-tent": 1, "gaping-jaw": 2 }, building: { "gaping-jaw": 1 } } };
    const salvage = ctx.homeRulesFor(MAD_MEGS_MOB.id).salvage(raised.home, "gaping-jaw");
    const outcome = tearDown(raised, "gaping-jaw");
    if (!outcome.ok) throw new Error("refused");
    expect(salvage).toBeGreaterThan(0);
    expect(outcome.state.home).toEqual({ levels: { "bonesetters-tent": 1 } });
    expect(outcome.state.funds).toBe(camp.funds + salvage);
    expect(outcome.state.ledger.entries).toEqual([{ kind: "salvage", subjectId: "gaping-jaw", amount: salvage }]);
    expect(outcome.events).toEqual([{ type: "improvementRemoved", improvementId: "gaping-jaw" }, { type: "fundsGained", amount: salvage, reason: "salvage", subjectId: "gaping-jaw" }]);
  });

  it("never brings in what raising it cost", () => {
    const built = run(camp, { type: "raise", improvementId: "gaping-jaw" }, ctx);
    expect(run(built, { type: "tearDown", improvementId: "gaping-jaw" }, ctx).funds).toBeLessThan(camp.funds);
  });

  it("keeps everybody in a band that no longer has room for them, but hires nobody", () => {
    const fighters = Array.from({ length: MAD_MEGS_MOB.baseCapacity + 1 }, (_, index) => ({ ...matriarch, id: `twin-${index}` }));
    const crowded = withLevels({ ...withFunds(camp, 1000), warband: { ...camp.warband, fighters } }, { "gaping-jaw": 1 });
    expect(attempt(crowded, { type: "hire", recruitId: "rioter" }, ctx).ok).toBe(true);
    const after = run(crowded, { type: "tearDown", improvementId: "gaping-jaw" }, ctx);
    expect(after.warband.fighters).toEqual(fighters);
    expect(refusalOf(attempt(after, { type: "hire", recruitId: "rioter" }, ctx)).code).toBe("rosterFull");
  });

  it("is a way to gold for a band that owes wages", () => {
    expect(tearDown(owing(camp, 7), "bonesetters-tent").ok).toBe(true);
  });

  it("gains nothing in a theme where nothing can be sold", () => {
    const divine = context(DIVINE);
    const sworn = run(newCampaign(divine), { type: "raise", improvementId: "patron-of-war" }, divine);
    const outcome = attempt(sworn, { type: "tearDown", improvementId: "patron-of-war" }, divine);
    expect(outcome.ok && outcome.events).toEqual([{ type: "improvementRemoved", improvementId: "patron-of-war" }]);
  });
});

describe("removeImprovement", () => {
  it("has an improvement gone, and changes nothing else", () => {
    const built = withLevels(camp, { "bonesetters-tent": 1, "gaping-jaw": 3 });
    const outcome = attempt(built, { type: "removeImprovement", improvementId: "gaping-jaw" }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.state).toEqual({ ...built, home: { levels: { "bonesetters-tent": 1 } } });
    expect(outcome.events).toEqual([{ type: "improvementRemoved", improvementId: "gaping-jaw" }]);
  });
});

describe.each(["tearDown", "removeImprovement"] as const)("%s", (type) => {
  it("refuses the wrong phase, what isn't built and what the warband can't build", () => {
    expect(refusalOf(attempt(inPhase(camp, "muster"), { type, improvementId: "bonesetters-tent" }, ctx)).code).toBe("wrongPhase");
    expect(refusalOf(attempt(camp, { type, improvementId: "gaping-jaw" }, ctx))).toEqual({ code: "notBuilt", improvementId: "gaping-jaw" });
    expect(refusalOf(attempt(camp, { type, improvementId: "sutlers-wagon" }, ctx)).code).toBe("unknownImprovement");
  });
});

describe("chooseMission", () => {
  it.each([["the board", "board", "sunken-farm"], ["the map of hell", "map", "toll-gate"]] as const)("takes what is offered on %s and starts the muster with nobody picked", (_, phase, missionId) => {
    const outcome = attempt(run(camp, { type: "goTo", phase }, ctx), { type: "chooseMission", missionId }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.state.phase).toBe("muster");
    expect(outcome.state.missionId).toBe(missionId);
    expect(outcome.state.musterSelection).toEqual([]);
    expect(outcome.events).toEqual([{ type: "missionChosen", missionId }, { type: "musterChanged", selection: [] }, { type: "phaseChanged", phase: "muster" }]);
  });

  it("keeps the team of the last mission, less those who can no longer go", () => {
    const sent = mustered(ctx, camp);
    const hurt = updateFighter(run(sent, { type: "goTo", phase: "board" }, ctx), matriarch.id, { condition: recovering });
    const next = run(hurt, { type: "chooseMission", missionId: "sunken-farm" }, ctx);
    expect(next.musterSelection).toEqual(sent.musterSelection.filter((id) => id !== matriarch.id));
  });

  it("offers each warband its own missions beside the shared ones", () => {
    expect(run(camp, { type: "chooseMission", missionId: "burning-chapel" }, ctx).missionId).toBe("burning-chapel");
    const company = createCampaign(ctx, LANDSKNECHTS.id, READY_BAND);
    expect(refusalOf(attempt(company, { type: "chooseMission", missionId: "burning-chapel" }, ctx))).toEqual({ code: "unknownMission", missionId: "burning-chapel" });
    expect(run(company, { type: "chooseMission", missionId: "devils-arrears" }, ctx).phase).toBe("muster");
  });

  it("goes for a relic only once the band has built where to keep it", () => {
    const forTheToe: Command = { type: "chooseMission", missionId: "relic-procession" };
    expect(refusalOf(attempt(camp, forTheToe, ctx))).toEqual({ code: "noPlaceForRelic", improvementId: "reliquary" });
    expect(run(withLevels(camp, { reliquary: 1 }), forTheToe, ctx)).toMatchObject({ phase: "muster", missionId: "relic-procession" });
  });

  it("goes nowhere in hell behind a gate that is shut, not even with what opens it, until the band has opened it", () => {
    const missionId = "court-fees";
    const toTheStorm: Command = { type: "chooseMission", missionId };
    for (const shut of [camp, withToe]) expect(refusalOf(attempt(shut, toTheStorm, ctx))).toEqual({ code: "unknownMission", missionId });
    expect(run(run(withToe, { type: "openWay", levelId: "the-storm" }, ctx), toTheStorm, ctx).missionId).toBe(missionId);
  });

  it("refuses an unknown mission and the wrong phase", () => {
    expect(refusalOf(attempt(camp, { type: "chooseMission", missionId: "nowhere" }, ctx)).code).toBe("unknownMission");
    expect(refusalOf(attempt(mustered(ctx, camp), { type: "chooseMission", missionId: "toll-gate" }, ctx)).code).toBe("wrongPhase");
  });
});

describe("openWay", () => {
  const further: Command = { type: "openWay", levelId: "the-storm" };

  it.each(["camp", "map"] as const)("opens the way down for good with the relic, which the band keeps, from the %s", (phase) => {
    const outcome = attempt(inPhase(withToe, phase), further, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.events).toEqual([{ type: "wayOpened", levelId: "the-storm" }]);
    expect(outcome.state).toEqual({ ...inPhase(withToe, phase), warband: { ...withToe.warband, waysOpened: ["the-storm"] } });
    expect(refusalOf(attempt(outcome.state, further, ctx)).code).toBe("unknownWay");
  });

  it("refuses a way that nobody has found, one that is found but barred, and one further down", () => {
    expect(refusalOf(attempt(camp, further, ctx))).toEqual({ code: "unknownWay", levelId: "the-storm" });
    const found = { ...camp, warband: { ...camp.warband, missionsDone: ["toll-gate", "cold-ovens"] } };
    expect(refusalOf(attempt(found, further, ctx))).toEqual({ code: "wayBarred", lootId: TOE });
    expect(refusalOf(attempt(withToe, { type: "openWay", levelId: "the-mire" }, ctx)).code).toBe("unknownWay");
  });

  it("refuses while a team is picked", () => {
    expect(refusalOf(attempt(inPhase(withToe, "muster"), further, ctx)).code).toBe("wrongPhase");
  });
});

describe("goTo", () => {
  it("walks between home and the board, and back to either from the muster", () => {
    const board = run(camp, { type: "goTo", phase: "board" }, ctx);
    expect(board.phase).toBe("board");
    expect(run(board, { type: "goTo", phase: "camp" }, ctx).phase).toBe("camp");
    expect(run(mustered(ctx, camp), { type: "goTo", phase: "board" }, ctx).phase).toBe("board");
    expect(run(mustered(ctx, camp), { type: "goTo", phase: "camp" }, ctx).phase).toBe("camp");
  });

  it("refuses to leave from the wrong place", () => {
    expect(refusalOf(attempt(camp, { type: "goTo", phase: "camp" }, ctx))).toEqual({
      code: "wrongPhase",
      expected: "muster",
      actual: "camp",
    });
    expect(refusalOf(attempt(inPhase(camp, "aftermath"), { type: "goTo", phase: "board" }, ctx)).code).toBe("wrongPhase");
  });
});

describe("toggleMuster", () => {
  const mustering = mustered(ctx, camp);

  it("takes a fighter out and puts them back", () => {
    const out = attempt(mustering, { type: "toggleMuster", fighterId: matriarch.id }, ctx);
    if (!out.ok) throw new Error("refused");
    expect(out.state.musterSelection).not.toContain(matriarch.id);
    expect(out.events).toEqual([{ type: "musterChanged", selection: out.state.musterSelection }]);
    expect(run(out.state, { type: "toggleMuster", fighterId: matriarch.id }, ctx).musterSelection).toContain(matriarch.id);
  });

  it("refuses the wrong phase, and unknown or recovering fighters", () => {
    expect(refusalOf(attempt(camp, { type: "toggleMuster", fighterId: matriarch.id }, ctx)).code).toBe("wrongPhase");
    expect(refusalOf(attempt(mustering, { type: "toggleMuster", fighterId: "ghost" }, ctx)).code).toBe("unknownFighter");
    const hurt = run(updateFighter(mustering, matriarch.id, { condition: recovering }), { type: "toggleMuster", fighterId: matriarch.id }, ctx);
    expect(refusalOf(attempt(hurt, { type: "toggleMuster", fighterId: matriarch.id }, ctx)).code).toBe("notEligible");
  });

  it("lets everyone fit go, however many they are", () => {
    const crowd = { ...camp, warband: { ...camp.warband, fighters: Array.from({ length: 20 }, (_, index) => ({ ...matriarch, id: `f-${index}` })) } };
    expect(mustered(ctx, crowd).musterSelection).toHaveLength(20);
  });
});

describe("joinBattle", () => {
  it("notes the mission and where the dice stood, and changes nothing else", () => {
    const mustering = mustered(ctx, camp);
    const outcome = attempt(mustering, { type: "joinBattle", dice: 77 }, ctx);
    expect(outcome).toEqual({ ok: true, state: mustering, events: [{ type: "battleJoined", missionId: firstMission(ctx, camp).id, dice: 77 }] });
  });

  it("refuses the wrong phase and a team of nobody", () => {
    expect(refusalOf(attempt(camp, { type: "joinBattle", dice: 1 }, ctx)).code).toBe("wrongPhase");
    const nobody = run(camp, { type: "chooseMission", missionId: firstMission(ctx, camp).id }, ctx);
    expect(refusalOf(attempt(nobody, { type: "joinBattle", dice: 1 }, ctx)).code).toBe("emptyMuster");
  });
});

describe("goBack", () => {
  it("puts the campaign back as it stood, its fighters up to date with their types", () => {
    const old = updateFighter(camp, matriarch.id, { equipment: ["old-spoon"] });
    const outcome = attempt(mustered(ctx, withFunds(camp, 1)), { type: "goBack", to: 4, campaign: old }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.state).toEqual(camp);
    expect(outcome.events.map(({ type }) => type)).toEqual(["wentBack", "fighterUpdated"]);
    expect(outcome.events[0]).toEqual({ type: "wentBack", to: 4 });
  });
});

describe("recordBattle", () => {
  const mustering = mustered(ctx, camp);

  it("runs the post-battle sequence, pays the mission's reward on a win and moves to the aftermath", () => {
    const battle = report(mustering, { loot: [{ lootId: "mammons-gold", amount: 20 }] });
    const outcome = attempt(mustering, { type: "recordBattle", report: battle }, ctx);
    if (!outcome.ok) throw new Error("refused");
    const { state } = outcome;
    const mission = firstMission(ctx, camp);
    const paid = mission.reward.find(({ lootId }) => lootId === "mammons-gold")!;
    const reward = state.lastAftermath?.loot.find((line) => line.reward && line.lootId === paid.lootId);
    expect(state.phase).toBe("aftermath");
    expect(reward?.funds).toBeGreaterThanOrEqual(paid.min);
    expect(reward?.funds).toBeLessThanOrEqual(paid.max);
    const besides = state.lastAftermath?.loot.filter((line) => line !== reward).reduce((sum, { funds }) => sum + funds, 0) ?? 0;
    expect(besides).toBeGreaterThanOrEqual(20);
    expect(state.funds).toBe(500 + besides + (reward?.funds ?? 0));
    expect(state.lastAftermath?.missionId).toBe(mission.id);
    expect(state.battlesSinceUpkeep).toBe(1);
    expect(state.warband.battlesPlayed).toBe(1);
    expect(state.lastAftermath).toMatchObject({
      reportId: "report-1",
      opponentName: "the Malebranche",
      outcome: "won",
      fundsGained: besides + (reward?.funds ?? 0),
    });
    expect(state.lastAftermath?.fighters.map((f) => f.name)).toEqual(mustering.warband.fighters.map((f) => f.name));
    expect(outcome.events.map((e) => e.type).slice(-2)).toEqual(["battleRecorded", "phaseChanged"]);
    expect(outcome.events).toContainEqual({ type: "fundsGained", amount: 20, reason: "loot", subjectId: "mammons-gold" });
    expect(outcome.events).toContainEqual({ type: "fundsGained", amount: reward?.funds, reason: "prize", subjectId: "mammons-gold" });
  });

  it("takes what a client asked for off the board once it is done, for good, but not while it isn't", () => {
    const { id } = firstMission(ctx, camp);
    const offeredAfter = (result: Partial<BattleReport>, state = mustering) => {
      const after = run(state, { type: "recordBattle", report: { ...report(state), ...result } }, ctx);
      return { after, offered: missionsOffered(ctx, after).map((mission) => mission.id) };
    };
    expect(offeredAfter({ winnerWarbandId: null }).offered).toContain(id);
    expect(offeredAfter({ objectiveMet: false }).offered).toContain(id);
    const { after, offered } = offeredAfter({ objectiveMet: true });
    expect(offered).not.toContain(id);
    expect(offered).toHaveLength(missionsOffered(ctx, camp).length - 1);
    const home = inPhase(after, "camp");
    expect(refusalOf(attempt(home, { type: "chooseMission", missionId: id }, ctx))).toMatchObject({ code: "unknownMission" });
    // Losing another battle later doesn't bring it back.
    expect(offeredAfter({ winnerWarbandId: null }, mustered(ctx, home)).offered).not.toContain(id);
  });

  it("tells of a way further down on the raid by which the band finds it, not before nor again after", () => {
    const raided = (...missionsDone: readonly string[]) => {
      const team = mustered(ctx, { ...camp, warband: { ...camp.warband, missionsDone } });
      const out = { ...team, missionId: "cold-ovens" };
      return run(out, { type: "recordBattle", report: report(out) }, ctx).lastAftermath?.foundWay;
    };
    expect([raided(), raided("toll-gate"), raided("toll-gate", "late-boat")]).toEqual([undefined, true, undefined]);
  });

  it("keeps the course of a battle fought turn by turn, which changes nothing", () => {
    const course = { sideId: "south", events: [{ type: "battleStarted" }] } as const;
    const outcome = attempt(mustering, { type: "recordBattle", report: { ...report(mustering), course } }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.events).toContainEqual({ type: "battleFought", course });
    expect(applyEvent(mustering, { type: "battleFought", course })).toBe(mustering);
  });

  it("announces deaths and drops the dead from the muster", () => {
    const deadly = { ...ctx, random: new ScriptedRandom([d100(1)]) };
    const battle = report(mustering, {
      takenOut: [matriarch.id],
      winner: "draw",
      abilitiesUsed: [{ abilityId: "riot", round: 2 }],
    });
    const outcome = attempt(updateFighter(mustering, matriarch.id, { lastingInjuries: ["mangled-hand"] }), { type: "recordBattle", report: battle }, deadly);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.events).toContainEqual({ type: "fighterDied", fighterId: matriarch.id });
    expect(outcome.state.musterSelection).not.toContain(matriarch.id);
    expect(outcome.state.lastAftermath?.outcome).toBe("draw");
    expect(outcome.state.lastAftermath?.abilitiesUsed).toEqual([{ abilityId: "riot", round: 2 }]);
    expect(outcome.state.lastAftermath?.fighters[0]).toMatchObject({ died: true, recruitId: matriarch.recruitId, lastingInjuries: ["mangled-hand"] });
  });

  it("has the band remember the battle its dead fell in, whatever battles come after", () => {
    const deadly = { ...ctx, random: new ScriptedRandom([d100(1)]) };
    const after = run(mustering, { type: "recordBattle", report: report(mustering, { takenOut: [matriarch.id] }) }, deadly);
    const fellIn = { battle: 1, missionId: firstMission(ctx, camp).id };
    expect(after.warband.dead).toEqual([expect.objectContaining({ id: matriarch.id, name: matriarch.name, fellIn: expect.objectContaining(fellIn) })]);
    const again = inPhase(after, "muster");
    const later = run(again, { type: "recordBattle", report: report(again) }, ctx);
    expect(later.warband.battlesPlayed).toBe(2);
    expect(later.warband.dead?.map((fighter) => fighter.fellIn)).toEqual([expect.objectContaining(fellIn)]);
  });

  it("goes on under a new leader when the leader dies, and announces them", () => {
    const deadly = { ...ctx, random: new ScriptedRandom([d100(1)]) };
    const outcome = attempt(mustering, { type: "recordBattle", report: report(mustering, { takenOut: [matriarch.id] }) }, deadly);
    if (!outcome.ok) throw new Error("refused");
    const newLeaderId = outcome.state.lastAftermath?.newLeaderId;
    expect(outcome.state.warband.fighters.find((fighter) => fighter.id === newLeaderId)?.leadsAs).toBe(matriarch.recruitId);
    expect(outcome.events).toContainEqual(expect.objectContaining({ type: "leaderSucceeded", newLeaderId, leadsAs: matriarch.recruitId }));
  });

  it("names a loss, which pays nothing, and copes with a report without an opponent", () => {
    const lost = report(mustering, { winner: "them" });
    const afterLoss = run(mustering, { type: "recordBattle", report: lost }, ctx);
    expect(afterLoss.lastAftermath?.outcome).toBe("lost");
    expect(afterLoss.funds).toBe(mustering.funds);
    const alone = {
      ...lost,
      participants: lost.participants.slice(0, 1),
      fighters: [{ ...lost.fighters[0]!, fighterId: "unnamed" }],
    };
    const record = reportProblem(alone, mustering.warband, ctx);
    expect(record).toBe('unknown fighter "unnamed"');
    const solo = { ...lost, participants: lost.participants.slice(0, 1) };
    expect(run(mustering, { type: "recordBattle", report: solo }, ctx).lastAftermath?.opponentName).toBe("an unknown warband");
  });

  it("refuses the wrong phase and a broken report", () => {
    expect(refusalOf(attempt(camp, { type: "recordBattle", report: report(camp) }, ctx)).code).toBe("wrongPhase");
    const stranger = { ...report(mustering), participants: [] };
    expect(refusalOf(attempt(mustering, { type: "recordBattle", report: stranger }, ctx))).toEqual({
      code: "invalidReport",
      reason: "the warband did not take part",
    });
  });
});

describe("report check", () => {
  it("refuses an injury the ruleset doesn't have", () => {
    const [first] = camp.warband.fighters;
    const hurt = (injuryId: string) => ({ ...report(camp), fighters: [{ warbandId: camp.warband.id, fighterId: first!.id, takenOut: { by: "a devil", injuryId } }] });
    expect(reportProblem(hurt("in-love"), camp.warband, ctx)).toContain("in-love");
    expect(reportProblem(hurt("lost-eye"), camp.warband, ctx)).toBeNull();
  });

  it("refuses unknown loot", () => {
    expect(reportProblem(report(camp, { loot: [{ lootId: "soul", amount: 1 }] }), camp.warband, ctx)).toBe('unknown loot "soul"');
    expect(reportProblem(report(camp), camp.warband, ctx)).toBeNull();
  });
});

describe("enterCamp", () => {
  const afterBattle = (state = mustered(ctx, camp)) => run(state, { type: "recordBattle", report: report(state) }, ctx);
  const afterBattleIn = (within: typeof ctx, state: typeof camp) => {
    const going = state.phase === "muster" ? state : run(state, { type: "chooseMission", missionId: firstMission(within, state).id }, within);
    return run(going, { type: "recordBattle", report: report(going) }, within);
  };
  /** The theme with every level of the tavern taking so many missions to build. */
  const slowBuildingContext = (missions: number) => {
    const improvements = ctx.theme.home.improvements.map((improvement) => improvement.id === "gaping-jaw" ? { ...improvement, levels: improvement.levels.map((level) => ({ ...level, buildMissions: missions })) } : improvement);
    return context({ ...ctx.theme, home: { ...ctx.theme.home, improvements } });
  };

  it("charges the buildings' upkeep and everyone's wages, more for those who went, and opens a new ledger", () => {
    const built = run(camp, { type: "raise", improvementId: "gaping-jaw" }, ctx);
    const going = run(mustered(ctx, built), { type: "toggleMuster", fighterId: fighterNamed(built, "Fat Mayken").id }, ctx);
    const fought = afterBattle(going);
    const outcome = attempt(fought, { type: "enterCamp" }, ctx);
    if (!outcome.ok) throw new Error("refused");
    // The field hospital (12) and the tavern (8); five went (0 + 15 + 12 + 12 + 12), at the wage they were sent at, and the brute stayed (6).
    const buildings = 20;
    const wages = 57;
    expect(outcome.state.phase).toBe("camp");
    expect(outcome.state.funds).toBe(fought.funds - buildings - wages);
    expect(outcome.state.battlesSinceUpkeep).toBe(0);
    expect(outcome.state.ledger).toEqual({
      opening: fought.funds,
      entries: [
        { kind: "upkeep", subjectId: null, amount: -buildings },
        { kind: "wages", subjectId: null, amount: -wages },
      ],
    });
    expect(outcome.events).toEqual([
      { type: "ledgerOpened" },
      { type: "fundsSpent", amount: buildings, reason: "upkeep", subjectId: null },
      { type: "fundsSpent", amount: wages, reason: "wages", subjectId: null },
      { type: "phaseChanged", phase: "camp" },
    ]);
  });

  it("gets every building under way a mission nearer done, and announces those that stand", () => {
    const slow = slowBuildingContext(2);
    const raised = run(camp, { type: "raise", improvementId: "gaping-jaw" }, slow);
    const once = run(afterBattleIn(slow, raised), { type: "enterCamp" }, slow);
    expect(slow.homeRulesFor(MAD_MEGS_MOB.id).missionsToBuild(once.home, "gaping-jaw")).toBe(1);
    const twice = attempt(afterBattleIn(slow, once), { type: "enterCamp" }, slow);
    if (!twice.ok) throw new Error("refused");
    expect(twice.state.home).toEqual({ levels: { "bonesetters-tent": 1, "gaping-jaw": 1 } });
    expect(twice.events).toContainEqual({ type: "improvementFinished", improvementId: "gaping-jaw", level: 1 });
  });

  it("lowers improvements it cannot pay for", () => {
    const fought = withFunds(afterBattle(mustered(ctx, withLevels(camp, { "bell-of-alarms": 1 }))), 1);
    const outcome = attempt(fought, { type: "enterCamp" }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.state.home).toEqual({ levels: {} });
    expect(outcome.state.funds).toBe(0);
    expect(outcome.state.ledger.entries).toEqual([{ kind: "wages", subjectId: null, amount: -1 }]);
    expect(outcome.events).toContainEqual({ type: "improvementLowered", improvementId: "bell-of-alarms", level: 0 });
  });

  it("owes each fighter the wages the coffer can't pay, in roster order, and pays them first after the next mission", () => {
    const fought = withFunds(afterBattle(), 20);
    const sent = fought.lastAftermath?.fighters.map((fighter) => fighter.fighterId) ?? [];
    const due = wagesDue(ctx, fought, sent).reduce((total, wage) => total + wage.amount, 0);
    const short = run(fought, { type: "enterCamp" }, ctx);
    // The field hospital's 12 first; the 8 left go to Old Trui, the first fighter paid a wage.
    expect(short.funds).toBe(0);
    expect(fighterNamed(short, "Mother Geertruy").owed).toBeUndefined();
    expect(fighterNamed(short, "Old Trui").owed).toBe(15 - 8);
    expect(short.warband.fighters.reduce((total, fighter) => total + (fighter.owed ?? 0), 0)).toBe(due - 8);
    const next = withFunds(afterBattleIn(ctx, short), 1000);
    const nextDue = wagesDue(ctx, next, next.lastAftermath?.fighters.map((fighter) => fighter.fighterId) ?? []).reduce((total, wage) => total + wage.amount, 0);
    const paid = run(next, { type: "enterCamp" }, ctx);
    expect(paid.warband.fighters.every((fighter) => fighter.owed === undefined)).toBe(true);
    expect(paid.funds).toBe(1000 - 12 - nextDue - (due - 8));
  });

  it("adds what each fighter was owed to their own wage, in whatever order the rules list the wages, and forgets nobody they leave out", () => {
    const mayken = fighterNamed(camp, "Fat Mayken").id;
    const { upkeep } = ctx.ruleset;
    const listed = { bill: upkeep.bill.bind(upkeep), wagesDue: (about: Parameters<typeof upkeep.wagesDue>[0]) => [...upkeep.wagesDue(about)].reverse().filter(({ fighterId }) => fighterId !== mayken) };
    const other = { ...ctx, ruleset: { ...ctx.ruleset, upkeep: listed } };
    const fought = withFunds(updateFighter(owing(afterBattle(), 9), mayken, { owed: 4 }), 0);
    const sent = fought.lastAftermath?.fighters.map((fighter) => fighter.fighterId) ?? [];
    const wages = new Map(wagesDue(ctx, fought, sent).map(({ fighterId, amount }) => [fighterId, amount]));
    const broke = run(fought, { type: "enterCamp" }, other);
    expect(fighterNamed(broke, "Neel Ladle").owed).toBe(wages.get(fighterNamed(fought, "Neel Ladle").id)! + 9);
    expect(fighterNamed(broke, "Fat Mayken").owed).toBe(4);
  });

  it("pays a fighter more for each level gained, but never one whose type takes no wage", () => {
    const veteran = updateFighter(updateFighter(camp, fighterNamed(camp, "Fat Mayken").id, { advances: 2 }), matriarch.id, { advances: 3 });
    const stayed = wagesDue(ctx, veteran, []);
    const wageOf = (name: string) => stayed.find((wage) => wage.fighterId === fighterNamed(veteran, name).id)?.amount;
    expect(wageOf("Fat Mayken")).toBe(6 + 2 * 1);
    expect(wageOf("Mother Geertruy")).toBe(0);
  });

  it("pays for a mission at the wage each fighter was sent at, and a level gained on it from the next", () => {
    // One lesson short of the next level.
    const fought = afterBattle(updateFighter(mustered(ctx, camp), fighterNamed(camp, "Old Trui").id, { experience: ADVANCE_THRESHOLDS[0]! - 1 }));
    const trui = fighterNamed(fought, "Old Trui");
    expect(trui.advances).toBeGreaterThan(0);
    const wageOf = (state: typeof camp) => wagesDue(ctx, state, [trui.id]).find((wage) => wage.fighterId === trui.id)?.amount;
    expect(wageOf(fought)).toBe(15);
    expect(wageOf(run(fought, { type: "enterCamp" }, ctx))).toBe(15 + 3 * trui.advances);
  });

  it("pays whoever took over at their old wage for the mission they were sent on, and as a leader from the next", () => {
    const going = mustered(ctx, camp);
    const deadly = { ...ctx, random: new ScriptedRandom([d100(1)]) };
    const fought = run(going, { type: "recordBattle", report: report(going, { takenOut: [matriarch.id] }) }, deadly);
    const heirId = fought.lastAftermath?.newLeaderId ?? "";
    const wageOf = (state: typeof camp) => wagesDue(ctx, state, [heirId]).find((wage) => wage.fighterId === heirId)?.amount;
    expect(wageOf(fought)).toBe(wagesDue(ctx, going, [heirId]).find((wage) => wage.fighterId === heirId)?.amount);
    expect(wageOf(fought)).toBeGreaterThan(0);
    const home = run(fought, { type: "enterCamp" }, ctx);
    expect(wageOf(home)).toBe(0);
    expect(wageOf({ ...fought, warband: home.warband, lastAftermath: { ...fought.lastAftermath!, newLeaderId: "another" } })).toBe(0);
  });

  it("refuses outside the aftermath", () => {
    expect(refusalOf(attempt(camp, { type: "enterCamp" }, ctx)).code).toBe("wrongPhase");
  });
});

describe("grantFunds", () => {
  it("adds funds, notes them in the ledger and announces them", () => {
    const outcome = attempt(camp, { type: "grantFunds", amount: 100 }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.state.funds).toBe(camp.funds + 100);
    expect(outcome.state.ledger.entries).toEqual([{ kind: "grant", subjectId: null, amount: 100 }]);
    expect(outcome.events).toEqual([{ type: "fundsGained", amount: 100, reason: "grant", subjectId: null }]);
  });

  it("works in every phase, so a tester can top up wherever they are", () => {
    for (const phase of ["camp", "board", "muster", "aftermath"] as const) {
      expect(run(inPhase(camp, phase), { type: "grantFunds", amount: 5 }, ctx).funds).toBe(camp.funds + 5);
    }
  });

  it("refuses an amount that isn't a positive whole number", () => {
    for (const amount of [0, -10, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(refusalOf(attempt(camp, { type: "grantFunds", amount }, ctx)).code).toBe("invalidAmount");
    }
  });
});

describe("queries", () => {
  it("prices hires and heals through home effects", () => {
    const rioter = MAD_MEGS_MOB.recruits.find((r) => r.id === "rioter")!;
    const home = withLevels(camp, { "gaping-jaw": 3, "bonesetters-tent": 2 });
    expect(hireCost(ctx, home, rioter)).toBe(rioter.cost - 15);
    expect(healCost(ctx, home, matriarch)).toBeNull();
    expect(healCost(ctx, home, { ...matriarch, condition: recovering })).toBe(37);
  });

  it("bills upkeep after a mission: the buildings' keep, and wages by who goes", () => {
    const everyone = camp.warband.fighters.map((fighter) => fighter.id);
    expect(upkeepBill(ctx, camp, [])).toEqual({ buildings: 12, wages: 18 });
    expect(upkeepBill(ctx, camp, everyone)).toEqual({ buildings: 12, wages: 69 });
    expect(upkeepBill(ctx, camp, everyone, 2)).toEqual({ buildings: 24, wages: 138 });
  });

  it("knows the guards only roughly until a watchtower counts them", () => {
    expect(intelLevel(ctx, camp)).toBe(0);
    expect(intelLevel(ctx, withLevels(camp, { "bell-of-alarms": 1 }))).toBe(1);
  });

  it("takes the mission chosen, or the first on offer for a game saved before missions", () => {
    expect(chosenMission(ctx, { ...camp, missionId: "counting-house" })?.id).toBe("counting-house");
    const { missionId: _none, ...older } = camp;
    expect(chosenMission(ctx, older)?.id).toBe(missionsOffered(ctx, camp)[0]?.id);
  });

  it("names a battlefield's size only where the mission does", () => {
    const mission = firstMission(ctx, camp);
    expect(encounterOf(ctx, { ...mission, size: "large" }).size).toBe("large");
    const { size: _none, ...without } = mission;
    expect(encounterOf(ctx, without)).not.toHaveProperty("size");
  });

  it("sends a mission's guards into battle, rated as the warband is", () => {
    const mission = ctx.missions.mission("toll-gate")!;
    const { name, opposition, terrains } = encounterOf(ctx, mission);
    expect(name).toBe(mission.name);
    expect(terrains).toEqual(mission.terrains);
    expect(opposition.name).toBe("Toll-imps");
    expect(opposition.fighters).toHaveLength(3);
    expect(new Set(opposition.fighters.map((fighter) => fighter.id)).size).toBe(3);
    expect(new Set(opposition.fighters.map((fighter) => fighter.recruitId))).toEqual(new Set(["imp"]));
    expect(opposition.fighters.every((fighter) => fighter.equipment.length > 0)).toBe(true);
    expect(opposition.rating).toBe(30);
  });

  it("previews the battle-ready roster with home effects and a rating", () => {
    const state = mustered(ctx, withLevels(camp, { "bell-of-alarms": 2 }));
    const { roster, draft } = previewMuster(ctx, state);
    expect(roster.fighters).toHaveLength(6);
    expect(roster.rating).toBe(60);
    expect(roster.abilities.map((a) => a.id)).toContain("tocsin");
    expect(draft.abilities.find((a) => a.reference.id === "tocsin")?.source).toEqual({
      kind: "home",
      improvementId: "bell-of-alarms",
    });
  });

  it("finds the warband type or fails loudly", () => {
    expect(warbandTypeOf(ctx, MAD_MEGS_MOB.id)).toBe(MAD_MEGS_MOB);
    expect(() => warbandTypeOf(ctx, "nobody")).toThrow();
  });
});

describe("fighter factory", () => {
  it("names hires from the pool, then numbers them", () => {
    const pool = { ...MAD_MEGS_MOB, namePool: ["Grietje"] };
    expect(nameForHire(pool, camp.warband)).toBe("Grietje");
    const taken = joinedBy(camp.warband, newFighter(camp.warband, MAD_MEGS_MOB.recruits[1]!, "Grietje", ctx.ruleset.advancement));
    expect(nameForHire(pool, taken)).toBe(`Grietje ${taken.nextSerial}`);
    expect(nameForHire({ ...pool, namePool: [] }, taken)).toBe(`Recruit ${taken.nextSerial}`);
  });

  it("gives every fighter a fresh id", () => {
    const recruit = MAD_MEGS_MOB.recruits[1]!;
    const first = newFighter(camp.warband, recruit, "New", ctx.ruleset.advancement);
    const second = newFighter(joinedBy(camp.warband, first), recruit, "Newer", ctx.ruleset.advancement);
    expect(new Set([...camp.warband.fighters, first, second].map((fighter) => fighter.id)).size).toBe(camp.warband.fighters.length + 2);
  });

  it("builds an accepted outcome", () => {
    expect(accepted(camp)).toEqual({ ok: true, state: camp, events: [] });
  });
});
