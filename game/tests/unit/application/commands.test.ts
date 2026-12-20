import { describe, expect, it } from "vitest";
import { accepted } from "../../../src/application/commands/command";
import { enlist, nameForHire } from "../../../src/application/fighterFactory";
import { createCampaign } from "../../../src/application/newCampaign";
import { defaultSelection, fighterCapacity, healCost, hireCost, previewMuster } from "../../../src/application/queries";
import { reportProblem } from "../../../src/application/reportCheck";
import { warbandTypeOf } from "../../../src/application/campaignContext";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";
import { ScriptedRandom, attempt, context, d100, fighterNamed, inPhase, mustered, newCampaign, refusalOf, report, run, updateFighter, withFunds, withLevels } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const matriarch = fighterNamed(camp, "Mother Geertruy");
const recovering = { kind: "recovering" as const, injuryId: "cracked-skull", battlesToMiss: 1 };
const RIOTER_COST = MAD_MEGS_MOB.recruits.find((recruit) => recruit.id === "rioter")!.cost;

describe("a new campaign", () => {
  it("starts at home with the starting roster and funds", () => {
    expect(camp.phase).toBe("camp");
    expect(camp.funds).toBe(120);
    expect(camp.ledger).toEqual({ opening: 120, entries: [] });
    expect(camp.warband.fighters.map((f) => f.name)).toEqual(MAD_MEGS_MOB.startingRoster.map((s) => s.name));
    expect(new Set(camp.warband.fighters.map((f) => f.id)).size).toBe(6);
  });

  it("refuses an unknown warband type or a broken starting roster", () => {
    expect(() => createCampaign(ctx, "nobody")).toThrow(/no warband type/);
    const broken = {
      ...ctx.theme,
      warbandTypes: [{ ...MAD_MEGS_MOB, startingRoster: [{ recruitId: "ghost", name: "G" }] }],
    };
    expect(() => createCampaign({ ...ctx, theme: broken }, MAD_MEGS_MOB.id)).toThrow(/unknown recruit/);
  });
});

describe("hire", () => {
  it("adds a fighter, pays and notes it in the ledger", () => {
    const outcome = attempt(camp, { type: "hire", recruitId: "rioter" }, ctx);
    if (!outcome.ok) throw new Error("refused");
    const hired = outcome.state.warband.fighters.at(-1);
    expect(hired).toMatchObject({ name: "Grietje", recruitId: "rioter", experience: 0 });
    expect(outcome.state.funds).toBe(120 - RIOTER_COST);
    expect(outcome.state.ledger.entries).toEqual([{ kind: "hire", subjectId: hired?.id, amount: -RIOTER_COST }]);
    expect(outcome.events).toEqual([{ type: "fighterHired", fighterId: hired?.id, cost: RIOTER_COST }]);
  });

  it("charges less with a tavern", () => {
    const state = run(withLevels(camp, { "gaping-jaw": 1 }), { type: "hire", recruitId: "rioter" }, ctx);
    expect(state.funds).toBe(120 - (RIOTER_COST - 3));
  });

  it("refuses the wrong phase, a leader, a full roster and short funds", () => {
    expect(refusalOf(attempt(inPhase(camp, "muster"), { type: "hire", recruitId: "rioter" }, ctx)).code).toBe("wrongPhase");
    expect(refusalOf(attempt(camp, { type: "hire", recruitId: "leader" }, ctx))).toEqual({
      code: "notHireable",
      recruitId: "leader",
    });
    expect(refusalOf(attempt(camp, { type: "hire", recruitId: "ghost" }, ctx)).code).toBe("notHireable");
    expect(refusalOf(attempt(withFunds(camp, 10), { type: "hire", recruitId: "rioter" }, ctx))).toEqual({
      code: "insufficientFunds",
      cost: RIOTER_COST,
      balance: 10,
    });
    const full = run(run(withFunds(camp, 1000), { type: "hire", recruitId: "rioter" }, ctx), { type: "hire", recruitId: "rioter" }, ctx);
    expect(refusalOf(attempt(full, { type: "hire", recruitId: "rioter" }, ctx))).toEqual({
      code: "rosterFull",
      capacity: 8,
    });
  });
});

describe("heal", () => {
  const hurt = updateFighter(camp, matriarch.id, { condition: recovering });

  it("pays to make a recovering fighter ready", () => {
    const outcome = attempt(hurt, { type: "heal", fighterId: matriarch.id }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(fighterNamed(outcome.state, "Mother Geertruy").condition).toEqual({ kind: "ready" });
    expect(outcome.state.funds).toBe(120 - 24);
    expect(outcome.events).toEqual([{ type: "fighterHealed", fighterId: matriarch.id, cost: 24 }]);
  });

  it("charges less with a surgeon", () => {
    expect(run(withLevels(hurt, { "bonesetters-tent": 1 }), { type: "heal", fighterId: matriarch.id }, ctx).funds).toBe(120 - 12);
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
    expect(outcome.state.home).toEqual({ levels: { "gaping-jaw": 1 } });
    expect(outcome.state.funds).toBe(80);
    expect(outcome.state.ledger.entries).toEqual([{ kind: "raise", subjectId: "gaping-jaw", amount: -40 }]);
    expect(outcome.events).toEqual([{ type: "improvementRaised", improvementId: "gaping-jaw", level: 1, cost: 40 }]);
  });

  it("refuses the wrong phase, the home's own refusals and short funds", () => {
    expect(refusalOf(attempt(inPhase(camp, "aftermath"), { type: "raise", improvementId: "gaping-jaw" }, ctx)).code).toBe("wrongPhase");
    expect(refusalOf(attempt(camp, { type: "raise", improvementId: "reliquary" }, ctx)).code).toBe("prerequisite");
    expect(refusalOf(attempt(withLevels(camp, { "bell-of-alarms": 2 }), { type: "raise", improvementId: "bell-of-alarms" }, ctx)).code).toBe("maxLevel");
    expect(refusalOf(attempt(withFunds(camp, 0), { type: "raise", improvementId: "gaping-jaw" }, ctx)).code).toBe("insufficientFunds");
  });

  it("refuses when the home offers no next level without saying why", () => {
    const silent = { ...ctx, homeRules: { ...ctx.homeRules, check: () => ({ nextLevel: null, refusals: [] }) } };
    expect(refusalOf(attempt(camp, { type: "raise", improvementId: "gaping-jaw" }, silent))).toEqual({
      code: "maxLevel",
    });
  });
});

describe("goTo", () => {
  it("musters the first ready fighters by default", () => {
    const hurt = updateFighter(camp, matriarch.id, { condition: recovering });
    const state = run(hurt, { type: "goTo", phase: "muster" }, ctx);
    expect(state.phase).toBe("muster");
    expect(state.musterSelection).toEqual(hurt.warband.fighters.slice(1).map((f) => f.id));
  });

  it("keeps an earlier choice that still holds", () => {
    const mustering = mustered(ctx, camp);
    const chosen = run(mustering, { type: "toggleMuster", fighterId: matriarch.id }, ctx);
    const back = run(run(chosen, { type: "goTo", phase: "camp" }, ctx), { type: "goTo", phase: "muster" }, ctx);
    expect(back.musterSelection).toEqual(chosen.musterSelection);
  });

  it("refuses to leave from the wrong place", () => {
    expect(refusalOf(attempt(camp, { type: "goTo", phase: "camp" }, ctx))).toEqual({
      code: "wrongPhase",
      expected: "muster",
      actual: "camp",
    });
    expect(refusalOf(attempt(inPhase(camp, "aftermath"), { type: "goTo", phase: "muster" }, ctx)).code).toBe("wrongPhase");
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

  it("refuses the wrong phase, unknown or recovering fighters, and a full muster", () => {
    expect(refusalOf(attempt(camp, { type: "toggleMuster", fighterId: matriarch.id }, ctx)).code).toBe("wrongPhase");
    expect(refusalOf(attempt(mustering, { type: "toggleMuster", fighterId: "ghost" }, ctx)).code).toBe("unknownFighter");
    const hurt = run(updateFighter(mustering, matriarch.id, { condition: recovering }), { type: "toggleMuster", fighterId: matriarch.id }, ctx);
    expect(refusalOf(attempt(hurt, { type: "toggleMuster", fighterId: matriarch.id }, ctx)).code).toBe("notEligible");
    const crowd = { ...mustering, musterSelection: ["a", "b", "c", "d", "e", "f", "g"] };
    expect(refusalOf(attempt(crowd, { type: "toggleMuster", fighterId: matriarch.id }, ctx))).toEqual({
      code: "musterFull",
      max: 7,
    });
  });
});

describe("recordBattle", () => {
  const mustering = mustered(ctx, camp);

  it("runs the post-battle sequence and moves to the aftermath", () => {
    const battle = report(mustering, { loot: [{ lootId: "mammons-gold", amount: 20 }] });
    const outcome = attempt(mustering, { type: "recordBattle", report: battle }, ctx);
    if (!outcome.ok) throw new Error("refused");
    const { state } = outcome;
    expect(state.phase).toBe("aftermath");
    expect(state.funds).toBe(140);
    expect(state.battlesSinceUpkeep).toBe(1);
    expect(state.warband.battlesPlayed).toBe(1);
    expect(state.lastAftermath).toMatchObject({
      reportId: "report-1",
      opponentName: "the Malebranche",
      outcome: "won",
      fundsGained: 20,
    });
    expect(state.lastAftermath?.fighters.map((f) => f.name)).toEqual(mustering.warband.fighters.map((f) => f.name));
    expect(outcome.events.map((e) => e.type)).toEqual(["battleRecorded", "phaseChanged"]);
  });

  it("announces deaths and drops the dead from the muster", () => {
    const deadly = { ...ctx, random: new ScriptedRandom([d100(1)]) };
    const battle = report(mustering, {
      takenOut: [matriarch.id],
      winner: "draw",
      abilitiesUsed: [{ abilityId: "riot", round: 2 }],
    });
    const outcome = attempt(mustering, { type: "recordBattle", report: battle }, deadly);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.events).toContainEqual({ type: "fighterDied", fighterId: matriarch.id });
    expect(outcome.state.musterSelection).not.toContain(matriarch.id);
    expect(outcome.state.lastAftermath?.outcome).toBe("draw");
    expect(outcome.state.lastAftermath?.abilitiesUsed).toEqual([{ abilityId: "riot", round: 2 }]);
  });

  it("names a loss and copes with a report without an opponent", () => {
    const lost = report(mustering, { winner: "them" });
    expect(run(mustering, { type: "recordBattle", report: lost }, ctx).lastAftermath?.outcome).toBe("lost");
    const alone = {
      ...lost,
      participants: lost.participants.slice(0, 1),
      fighters: [{ ...lost.fighters[0]!, fighterId: "unnamed" }],
    };
    const record = reportProblem(alone, mustering.warband, ctx.theme);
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
  it("refuses unknown loot", () => {
    expect(reportProblem(report(camp, { loot: [{ lootId: "soul", amount: 1 }] }), camp.warband, ctx.theme)).toBe('unknown loot "soul"');
    expect(reportProblem(report(camp), camp.warband, ctx.theme)).toBeNull();
  });
});

describe("enterCamp", () => {
  const afterBattle = (state = mustered(ctx, camp)) => run(state, { type: "recordBattle", report: report(state) }, ctx);

  it("charges upkeep for the battles played and opens a new ledger", () => {
    const built = run(camp, { type: "raise", improvementId: "gaping-jaw" }, ctx);
    const fought = afterBattle(mustered(ctx, built));
    const outcome = attempt(fought, { type: "enterCamp" }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.state.phase).toBe("camp");
    expect(outcome.state.funds).toBe(fought.funds - 2);
    expect(outcome.state.battlesSinceUpkeep).toBe(0);
    expect(outcome.state.ledger).toEqual({
      opening: fought.funds,
      entries: [{ kind: "upkeep", subjectId: null, amount: -2 }],
    });
    expect(outcome.events).toEqual([
      { type: "upkeepCharged", amount: 2 },
      { type: "phaseChanged", phase: "camp" },
    ]);
  });

  it("lowers improvements it cannot pay for", () => {
    const fought = withFunds(afterBattle(mustered(ctx, withLevels(camp, { "bell-of-alarms": 1 }))), 1);
    const outcome = attempt(fought, { type: "enterCamp" }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.state.home).toEqual({ levels: {} });
    expect(outcome.state.ledger.entries).toEqual([]);
    expect(outcome.events[0]).toEqual({ type: "improvementLowered", improvementId: "bell-of-alarms", level: 0 });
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
    expect(outcome.events).toEqual([{ type: "fundsGranted", amount: 100 }]);
  });

  it("works in every phase, so a tester can top up wherever they are", () => {
    for (const phase of ["camp", "muster", "aftermath"] as const) {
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
    expect(hireCost(ctx, home, rioter)).toBe(rioter.cost - 5);
    expect(fighterCapacity(ctx, home)).toBe(9);
    expect(healCost(ctx, home, matriarch)).toBeNull();
    expect(healCost(ctx, home, { ...matriarch, condition: recovering })).toBe(6);
  });

  it("previews the battle-ready roster with home effects and a rating", () => {
    const state = mustered(ctx, withLevels(camp, { "bell-of-alarms": 1 }));
    const { roster, draft } = previewMuster(ctx, state);
    expect(roster.fighters).toHaveLength(6);
    expect(roster.rating).toBe(60);
    expect(roster.abilities.map((a) => a.id)).toContain("tocsin");
    expect(draft.abilities.find((a) => a.reference.id === "tocsin")?.source).toEqual({
      kind: "home",
      improvementId: "bell-of-alarms",
    });
  });

  it("defaults the muster to eligible fighters, up to the limit", () => {
    expect(defaultSelection(ctx, camp)).toHaveLength(6);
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
    const taken = enlist(camp.warband, MAD_MEGS_MOB.recruits[1]!, "Grietje").warband;
    expect(nameForHire(pool, taken)).toBe(`Grietje ${taken.nextSerial}`);
    expect(nameForHire({ ...pool, namePool: [] }, taken)).toBe(`Recruit ${taken.nextSerial}`);
  });

  it("gives every fighter a fresh id", () => {
    const { warband, fighter } = enlist(camp.warband, MAD_MEGS_MOB.recruits[1]!, "New");
    expect(fighter.id).toBe(`${camp.warband.id}-f${camp.warband.nextSerial}`);
    expect(warband.nextSerial).toBe(camp.warband.nextSerial + 1);
  });

  it("builds an accepted outcome", () => {
    expect(accepted(camp)).toEqual({ ok: true, state: camp, events: [] });
  });
});
