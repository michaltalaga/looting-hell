import { describe, expect, it } from "vitest";
import { addFunds, debugModel, STANDARD_DEBUG_TOOLS } from "../../../src/application/debug/debugTools";
import { aftermathModel } from "../../../src/application/view/aftermathModel";
import { campModel } from "../../../src/application/view/campModel";
import { headerModel } from "../../../src/application/view/headerModel";
import { musterModel } from "../../../src/application/view/musterModel";
import { strategicViewModel } from "../../../src/application/view/strategicViewModel";
import type { CampScreenModel } from "../../../src/application/view/viewModel";
import { describeRefusal, money, plural, signed } from "../../../src/application/view/words";
import type { Refusal } from "../../../src/domain/model/refusal";
import type { AftermathRecord } from "../../../src/domain/model/aftermath";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { HELLMOUTH_CAMP } from "../../../src/themes/lootingHell/home";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";
import { context, fighterNamed, inPhase, mustered, newCampaign, report, run, updateFighter, withFunds, withLevels } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const matriarch = fighterNamed(camp, "Mother Geertruy");
const costOf = (recruitId: string) => MAD_MEGS_MOB.recruits.find((recruit) => recruit.id === recruitId)!.cost;
const card = (model: CampScreenModel, id: string) => {
  const found = model.improvements.find((c) => c.improvementId === id);
  if (!found) throw new Error(id);
  return found;
};

describe("words", () => {
  it("formats money, signs and plurals", () => {
    expect(money(25, ctx)).toBe("25 gold");
    expect(signed(-18)).toBe("−18");
    expect(signed(0)).toBe("+0");
    expect(plural(1, "battle", "battles")).toBe("1 battle");
    expect(plural(2, "battle", "battles")).toBe("2 battles");
  });

  const refusals: [Refusal, string][] = [
    [{ code: "insufficientFunds", cost: 40, balance: 10 }, "Not enough gold: it costs 40 and you have 10."],
    [{ code: "maxLevel" }, "Already at its highest level."],
    [{ code: "prerequisite", improvementId: "cauldron-forge", level: 2 }, "Needs Cauldron Forge, level 2."],
    [{ code: "exclusive", groupId: "g", takenBy: "unknown-place" }, "Ruled out by unknown-place."],
    [{ code: "capacity", needed: 2, free: 1 }, "Needs 2 capacity; 1 free."],
    [{ code: "rosterFull", capacity: 8 }, "No free places: the warband holds 8."],
    [{ code: "notHireable", recruitId: "leader" }, "That kind of fighter can't be hired."],
    [{ code: "notRecovering", fighterId: matriarch.id }, "Mother Geertruy needs no healing."],
    [{ code: "notHealable", fighterId: "ghost" }, "That fighter can't be healed."],
    [{ code: "unknownFighter", fighterId: "ghost" }, "That fighter isn't in the warband."],
    [{ code: "unknownImprovement", improvementId: "moat" }, "There is no such building."],
    [{ code: "wrongPhase", expected: "camp", actual: "muster" }, "That can't be done during the muster."],
    [{ code: "musterFull", max: 7 }, "At most 7 fighters can go."],
    [{ code: "notEligible", fighterId: matriarch.id }, "Mother Geertruy can't fight yet."],
    [{ code: "emptyMuster" }, "Choose at least one fighter."],
    [{ code: "invalidReport", reason: "no" }, "The battle report was rejected: no."],
    [{ code: "invalidAmount", amount: -5 }, "-5 isn't an amount that can be added."],
  ];

  it.each(refusals)("describes %o", (refusal, text) => {
    expect(describeRefusal(refusal, camp, ctx)).toBe(text);
  });
});

describe("header", () => {
  it("shows the warband, its funds and where it is in the loop", () => {
    const header = headerModel(camp, ctx);
    expect(header).toMatchObject({
      warbandName: "Mad Meg's mob",
      summary: "6 fighters · 0 battles played",
      fundsLabel: "120 gold",
    });
    expect(header.fundsNote).toBe("Arrived with 120");
    expect(header.steps.map((s) => `${s.label}:${s.status}`)).toEqual([
      "Aftermath:done",
      "Camp:current",
      "Muster:upcoming",
      "Battle:upcoming",
    ]);
    expect(header.steps.map((s) => s.intent)).toEqual([null, null, { type: "goTo", phase: "muster" }, null]);
  });

  it("offers the way back from the muster and notes upkeep", () => {
    const header = headerModel(mustered(ctx, withLevels(camp, { "gaping-jaw": 1 })), ctx);
    expect(header.fundsNote).toBe("Upkeep after battle: 2");
    expect(header.steps[1]?.intent).toEqual({ type: "goTo", phase: "camp" });
  });

  it("notes the battle's gain in the aftermath", () => {
    const fought = run(mustered(ctx, camp), { type: "recordBattle", report: report(mustered(ctx, camp)) }, ctx);
    expect(headerModel(fought, ctx).fundsNote).toBe("+0 from this battle");
    expect(headerModel({ ...fought, lastAftermath: null }, ctx).fundsNote).toBe("+0 from this battle");
    expect(headerModel({ ...camp, warband: { ...camp.warband, fighters: [matriarch], battlesPlayed: 1 } }, ctx).summary).toBe("1 fighter · 1 battle played");
  });
});

describe("camp screen", () => {
  it("lists the roster, hires and improvements", () => {
    const model = campModel(camp, ctx);
    expect(model.placesLabel).toBe("6 of 8 places");
    expect(model.roster[0]).toMatchObject({
      name: "Mother Geertruy",
      detail: "Matriarch",
      badge: { text: "0 XP", tone: "muted" },
      action: null,
    });
    expect(model.hires.map((h) => h.label)).toEqual(["rioter", "looter", "hag", "ringer", "brute"].map((id) => `Hire a ${id} · ${costOf(id)} gold`));
    expect(model.legend.map((b) => b.text)).toEqual(["Roster change", "Ability", "Camp only"]);
    expect(model.capacityLabel).toBeNull();
    expect(model.toMuster.enabled).toBe(true);
    expect(model.toGames.intent).toEqual({ type: "toGames" });
  });

  it("explains why an action is disabled", () => {
    const poor = campModel(withFunds(camp, 35), ctx);
    expect(poor.hires.find((h) => h.label.includes("brute"))).toMatchObject({
      enabled: false,
      reason: `Not enough gold: it costs ${costOf("brute")} and you have 35.`,
    });
    expect(card(poor, "gaping-jaw").action).toMatchObject({ label: "Build · 40 gold", enabled: false });
    const full = run(run(withFunds(camp, 500), { type: "hire", recruitId: "rioter" }, ctx), { type: "hire", recruitId: "rioter" }, ctx);
    expect(campModel(full, ctx).hires[0]).toMatchObject({
      enabled: false,
      reason: "No free places: the warband holds 8.",
    });
  });

  it("marks hires and recovering fighters, and offers healing", () => {
    const hired = run(camp, { type: "hire", recruitId: "rioter" }, ctx);
    expect(campModel(hired, ctx).roster.at(-1)?.badge).toEqual({ text: "Hired", tone: "green" });
    const hurt = updateFighter(camp, matriarch.id, {
      condition: { kind: "recovering", injuryId: "cracked-skull", battlesToMiss: 2 },
      lastingInjuries: ["lost-eye"],
    });
    const row = campModel(hurt, ctx).roster[0];
    expect(row).toMatchObject({
      detail: "Matriarch · lost an eye · cracked skull",
      badge: { text: "Misses 2 battles", tone: "ember" },
    });
    expect(row?.action).toMatchObject({
      label: "Heal · 24 gold",
      intent: { type: "heal", fighterId: matriarch.id },
      enabled: true,
    });
    const odd = updateFighter(camp, matriarch.id, { recruitId: "ghost" });
    expect(campModel(odd, ctx).roster[0]?.detail).toBe("ghost");
  });

  it("shows each improvement's status, level and next step", () => {
    const home = withLevels(camp, { "gaping-jaw": 1, "bell-of-alarms": 2, "cauldron-forge": 1, reliquary: 1 });
    const model = campModel(home, ctx);
    expect(card(model, "gaping-jaw")).toMatchObject({
      status: "built",
      levelLabel: "Level 1 of 3",
      next: "Level 2: Rioters cost 5 gold less to hire.",
      upkeepLabel: "Upkeep 2",
      action: { label: "Raise · 50 gold", enabled: true },
      tags: [{ text: "Roster change", tone: "green" }],
    });
    expect(card(model, "bell-of-alarms")).toMatchObject({ status: "complete", next: null, action: null });
    expect(card(model, "bell-of-alarms").tags.map((t) => t.text)).toEqual([
      "Ability · Tocsin",
      "Ability · Hidden in the crowd",
    ]);
    expect(card(model, "reliquary")).toMatchObject({
      status: "dormant",
      levelLabel: "Level 1 of 2 · dormant",
      next: "Needs Cauldron Forge, level 2.",
      upkeepLabel: "Upkeep 0",
      action: { enabled: false, reason: "Needs Cauldron Forge, level 2." },
    });
    expect(card(campModel(camp, ctx), "reliquary")).toMatchObject({
      status: "locked",
      levelLabel: "Not built",
      upkeepLabel: "Upkeep 6",
    });
    expect(card(campModel(camp, ctx), "fences-stall")).toMatchObject({
      status: "unbuilt",
      next: null,
      tags: [{ text: "Camp only" }],
    });
  });

  it("keeps a ledger of the visit", () => {
    let state = withFunds(camp, 500);
    state = run(state, { type: "raise", improvementId: "gaping-jaw" }, ctx);
    state = run(state, { type: "hire", recruitId: "rioter" }, ctx);
    const hurt = updateFighter(state, matriarch.id, {
      condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 },
    });
    state = run(hurt, { type: "heal", fighterId: matriarch.id }, ctx);
    state = {
      ...state,
      ledger: { ...state.ledger, entries: [{ kind: "upkeep", subjectId: null, amount: -2 }, ...state.ledger.entries] },
    };
    const ledger = campModel(state, ctx).ledger;
    expect(ledger.rows.map((r) => `${r.label} ${r.amount}`)).toEqual([
      "When you arrived 120",
      "Upkeep −2",
      "Building: The Gaping Jaw −40",
      `Hire Grietje −${costOf("rioter") - 3}`,
      "Heal Mother Geertruy −16",
    ]);
    expect(ledger.total).toBe(String(state.funds));
    expect(ledger.note).toBe("Next upkeep: 2 gold, after your next battle.");
  });

  it("shows gold added in debug mode as income, and spending as spending", () => {
    const state = run(run(camp, { type: "raise", improvementId: "gaping-jaw" }, ctx), { type: "grantFunds", amount: 100 }, ctx);
    const rows = campModel(state, ctx).ledger.rows.slice(1);
    expect(rows.map((r) => [r.amount, r.tone])).toEqual([
      ["−40", "ember"],
      ["+100", "green"],
    ]);
    expect(rows[1]?.label).not.toBe(rows[0]?.label);
    expect(campModel(state, ctx).ledger.total).toBe(String(camp.funds - 40 + 100));
  });

  it("lists the stash and blocks the muster when nobody can fight", () => {
    const stashed = { ...camp, warband: { ...camp.warband, stash: [{ lootId: "gilded-lead-cloak", amount: 2 }] } };
    expect(campModel(stashed, ctx).stash).toEqual([{ name: "Gilded lead cloak", amount: "×2" }]);
    const sick = camp.warband.fighters.reduce(
      (state, f) => updateFighter(state, f.id, { condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 } }),
      camp,
    );
    expect(campModel(sick, ctx).toMuster).toMatchObject({ enabled: false, reason: "Nobody is fit to fight." });
  });

  it("shows a capacity budget when the home has one", () => {
    const tents = context({ ...LOOTING_HELL, home: { ...HELLMOUTH_CAMP, capacity: { name: "tents", budget: 4 } } });
    expect(campModel(newCampaign(tents), tents).capacityLabel).toBe("0 of 4 tents");
    const homeRules = Object.assign(Object.create(Object.getPrototypeOf(ctx.homeRules) as object), ctx.homeRules, {
      capacity: () => ({ used: 1, budget: 4 }),
    }) as typeof ctx.homeRules;
    expect(campModel(camp, { ...ctx, homeRules }).capacityLabel).toBe("1 of 4");
  });
});

describe("muster screen", () => {
  it("shows choices, the sealed roster and its abilities", () => {
    const state = mustered(ctx, withLevels(camp, { "cauldron-forge": 3, "bell-of-alarms": 1 }));
    const model = musterModel(state, ctx, false);
    expect(model.countLabel).toBe("6 of 7 places");
    expect(model.statHeaders).toEqual(["Move", "Toughness", "Wounds", "Size"]);
    expect(model.choices[0]).toMatchObject({
      name: "Mother Geertruy",
      detail: "Matriarch",
      checked: true,
      enabled: true,
      note: null,
    });
    expect(model.applied).toEqual([
      "Cauldron Forge: cleaver for Mother Geertruy",
      "Cauldron Forge: cleaver for Old Trui",
      "Cauldron Forge: +1 Toughness for Fat Mayken",
      "Bell of Alarms: Tocsin",
    ]);
    const mayken = model.rows.find((r) => r.name === "Fat Mayken");
    expect(mayken?.values.map((v) => `${v.text}${v.boosted ? "*" : ""}`)).toEqual(["4", "5*", "16", "3"]);
    expect(model.rows[0]?.gear).toEqual([
      { name: "Sword", fromHome: null },
      { name: "Breastplate", fromHome: null },
      { name: "Cleaver", fromHome: "Cauldron Forge" },
    ]);
    // An ability several fighters have is one card, naming the first of them.
    expect(model.abilities.map((a) => [a.name, a.source])).toEqual([
      ["Riot", "Warband"],
      ["Light fingers", "Warband"],
      ["Battle cry", "Mother Geertruy"],
      ["Shrill scolding", "Mother Geertruy and 1 other"],
      ["Meg's charge", "Mother Geertruy"],
      ["Evil eye", "Old Trui"],
      ["Mob rush", "Old Trui and 4 others"],
      ["Grab and run", "Kaat the Sack and 2 others"],
      ["Tocsin", "Bell of Alarms"],
    ]);
    expect(model.fight).toMatchObject({ enabled: true, reason: null });
  });

  it("labels gear abilities and unknown items", () => {
    let state = withFunds(camp, 500);
    state = run(state, { type: "hire", recruitId: "ringer" }, ctx);
    state = mustered(ctx, updateFighter(state, matriarch.id, { equipment: ["mystery"], recruitId: "ghost" }));
    const model = musterModel(state, ctx, false);
    expect(model.abilities.map((a) => a.source)).toContain("Handbell · Grietje");
    expect(model.rows[0]?.gear).toEqual([{ name: "mystery", fromHome: null }]);
    expect(model.choices[0]?.detail).toBe("ghost");
  });

  it("shows unknown abilities and stats by id", () => {
    const state = mustered(ctx, updateFighter(camp, matriarch.id, { abilities: [{ id: "secret" }], stats: {} }));
    const model = musterModel(state, ctx, false);
    expect(model.abilities.find((a) => a.name === "secret")?.rule).toBe("");
    expect(model.rows[0]?.values[0]?.text).toBe("0");
  });

  it("blocks fighting while busy or with nobody chosen, and marks the unfit", () => {
    const state = mustered(ctx, updateFighter(camp, matriarch.id, { condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 } }));
    expect(musterModel(state, ctx, true)).toMatchObject({
      fight: { enabled: false, reason: "The battle is under way." },
      back: { enabled: false },
    });
    expect(musterModel(state, ctx, false).choices[0]).toMatchObject({ enabled: false, note: "Misses 1 battle" });
    const empty = { ...state, musterSelection: [] };
    expect(musterModel(empty, ctx, false).fight).toMatchObject({
      enabled: false,
      reason: "Choose at least one fighter.",
    });
  });
});

describe("aftermath screen", () => {
  const record: AftermathRecord = {
    reportId: "r",
    opponentName: "the Malebranche",
    outcome: "won",
    rounds: 5,
    locationTag: "bridge",
    fighters: [
      {
        fighterId: "a",
        name: "A",
        takenOutBy: "a devil",
        injuryId: "dead",
        died: true,
        experienceGained: 0,
        advances: [],
      },
      {
        fighterId: "b",
        name: "B",
        takenOutBy: "a devil",
        injuryId: "cracked-skull",
        died: false,
        experienceGained: 1,
        advances: [],
      },
      {
        fighterId: "c",
        name: "C",
        takenOutBy: "a devil",
        injuryId: "lost-eye",
        died: false,
        experienceGained: 1,
        advances: [],
      },
      {
        fighterId: "d",
        name: "D",
        takenOutBy: null,
        injuryId: null,
        died: false,
        experienceGained: 3,
        advances: [{ statId: "move", amount: 1 }],
      },
      { fighterId: "e", name: "E", takenOutBy: null, injuryId: null, died: false, experienceGained: 2, advances: [] },
    ],
    loot: [
      { lootId: "mammons-gold", amount: 20, funds: 24 },
      { lootId: "gilded-lead-cloak", amount: 1, funds: 0 },
    ],
    underdog: { ratingGap: 30, funds: 15, experience: 1 },
    abilitiesUsed: [{ abilityId: "riot", round: 2 }],
    fundsGained: 39,
  };
  const state = {
    ...inPhase(withLevels(camp, { "gaping-jaw": 1 }), "aftermath"),
    lastAftermath: record,
    battlesSinceUpkeep: 1,
  };

  it("tells what happened to every fighter", () => {
    const model = aftermathModel(state, ctx);
    expect(model).toMatchObject({
      title: "Victory",
      summary: "Beat the Malebranche after 5 rounds.",
      total: "39 gold",
    });
    expect(model.facts.map((f) => f.value)).toEqual(["bridge", "3 of 5", "2"]);
    expect(model.abilities).toEqual([{ name: "Riot", when: "round 2" }]);
    expect(model.fighters.map((f) => `${f.result}|${f.tone}`)).toEqual([
      "Dead|ember",
      "Misses next fight|ember",
      "−1 Toughness, for good|ember",
      "Advance: +1 Move|gold",
      "—|muted",
    ]);
    expect(model.fighters[0]).toMatchObject({ takenOut: "By a devil", injury: "Dead", experience: "+0" });
    expect(model.fighters[4]).toMatchObject({ takenOut: "Stood to the end", injury: "—" });
    expect(model.loot).toEqual([
      { name: "Mammon's gold", detail: "Into the coffer", amount: "+24" },
      { name: "Gilded lead cloak", detail: "To the stash, ×1", amount: "—" },
    ]);
    expect(model.underdog?.amount).toBe("+15 gold");
    expect(model.upkeepNote).toBe("Upkeep for this battle, 2 gold, is charged at camp.");
    expect(model.continue).toMatchObject({ label: "Back to camp", intent: { type: "enterCamp" } });
  });

  it("words a loss and a draw, with no location or underdog", () => {
    const lost = {
      ...state,
      lastAftermath: { ...record, outcome: "lost" as const, locationTag: null, underdog: null },
    };
    expect(aftermathModel(lost, ctx)).toMatchObject({
      title: "Driven off",
      underdog: null,
      facts: [{ value: "Not recorded" }, {}, {}],
    });
    const draw = { ...state, lastAftermath: { ...record, outcome: "draw" as const } };
    expect(aftermathModel(draw, ctx).summary).toBe("Drew with the Malebranche after 5 rounds.");
    const short = { ...state, lastAftermath: { ...record, rounds: 1 } };
    expect(aftermathModel(short, ctx).summary).toBe("Beat the Malebranche after 1 round.");
  });

  it("needs a recorded battle", () => {
    expect(() => aftermathModel(inPhase(camp, "aftermath"), ctx)).toThrow();
  });
});

describe("strategic view model", () => {
  it("picks the screen for the phase and carries the status", () => {
    expect(strategicViewModel(camp, ctx, { notice: "hi", busy: false })).toMatchObject({
      screen: { kind: "camp" },
      notice: "hi",
    });
    expect(strategicViewModel(mustered(ctx, camp), ctx, { notice: null, busy: true }).screen.kind).toBe("muster");
  });

  it("names the player's warband as the one whose UI kit the screens wear", () => {
    expect(strategicViewModel(camp, ctx, { notice: null, busy: false }).uiKit).toBe(camp.warband.typeId);
  });

  it("offers debug tools only when given some", () => {
    expect(strategicViewModel(camp, ctx, { notice: null, busy: false }).debug).toBeNull();
    const debug = strategicViewModel(camp, ctx, { notice: null, busy: false }, STANDARD_DEBUG_TOOLS).debug;
    expect(debug?.actions.map((action) => action.intent)).toEqual([
      { type: "grantFunds", amount: 100 },
      { type: "grantFunds", amount: 1000 },
    ]);
    expect(debug?.actions.every((action) => action.enabled)).toBe(true);
  });

  it("names a debug grant in the theme's currency", () => {
    const divine = context(DIVINE);
    expect(debugModel([addFunds(7)], newCampaign(divine), divine)?.actions[0]?.label).toBe("+7 favour");
  });

  it("uses the theme's own words", () => {
    const divine = context(DIVINE);
    const model = strategicViewModel(newCampaign(divine), divine, { notice: null, busy: false });
    expect(model.header.fundsLabel).toBe("30 favour");
    expect(model.header.steps.map((s) => s.label)).toEqual(["Judgement", "Devotion", "Procession", "Battle"]);
    expect(model.screen.kind === "camp" && model.screen.legend[2]?.text).toBe("Devotion only");
  });
});
