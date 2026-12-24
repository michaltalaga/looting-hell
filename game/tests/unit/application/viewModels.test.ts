import { describe, expect, it } from "vitest";
import { addFunds, debugModel, STANDARD_DEBUG_TOOLS } from "../../../src/application/debug/debugTools";
import { aftermathModel } from "../../../src/application/view/aftermathModel";
import { campModel } from "../../../src/application/view/campModel";
import { boardModel } from "../../../src/application/view/boardModel";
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
import { hireCost } from "../../../src/application/queries";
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
    [{ code: "underConstruction", improvementId: "gaping-jaw", missionsLeft: 2 }, "Still being built: ready after 2 missions."],
    [{ code: "unknownMission", missionId: "moon" }, "That mission isn't on offer."],
    [{ code: "noMission" }, "Choose a mission first."],
    [{ code: "notHireable", recruitId: "leader" }, "That kind of fighter can't be hired."],
    [{ code: "notRecovering", fighterId: matriarch.id }, "Mother Geertruy needs no healing."],
    [{ code: "notHealable", fighterId: "ghost" }, "That fighter can't be healed."],
    [{ code: "unknownFighter", fighterId: "ghost" }, "That fighter isn't in the warband."],
    [{ code: "unknownImprovement", improvementId: "moat" }, "There is no such building."],
    [{ code: "wrongPhase", expected: "camp", actual: "muster" }, "That can't be done during the muster."],
    [{ code: "notEligible", fighterId: matriarch.id }, "Mother Geertruy can't fight yet."],
    [{ code: "emptyMuster" }, "Choose at least one fighter."],
    [{ code: "invalidReport", reason: "no" }, "The battle report was rejected: no."],
    [{ code: "invalidAmount", amount: -5 }, "-5 isn't an amount that can be added."],
    [{ code: "rosterFull", capacity: 10 }, "No free places: the warband holds 10."],
    [{ code: "wagesOwed", amount: 30 }, "Your fighters are owed 30 gold in wages: pay them first."],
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
      summary: "6 fighters · 0 missions done",
      fundsLabel: "500 gold",
    });
    expect(header.fundsNote).toBe("Arrived with 500");
    expect(header.steps.map((s) => `${s.label}:${s.status}`)).toEqual([
      "Aftermath:done",
      "Camp:current",
      "Missions:upcoming",
      "Muster:upcoming",
      "Battle:upcoming",
    ]);
    expect(header.steps.map((s) => s.intent)).toEqual([null, null, { type: "goTo", phase: "board" }, null, null]);
  });

  it("offers the muster step once a mission is chosen", () => {
    const chosen = { ...camp, missionId: "toll-gate" };
    expect(headerModel(chosen, ctx).steps[3]?.intent).toEqual({ type: "goTo", phase: "muster" });
  });

  it("offers the way back from the muster and notes upkeep", () => {
    const header = headerModel(mustered(ctx, withLevels(camp, { "gaping-jaw": 1 })), ctx);
    // The tavern's keep (8) and everyone's wage on a mission (0 + 15 + 12 + 18 + 12 + 12).
    expect(header.fundsNote).toBe("Due after: 77");
    expect(header.steps[1]?.intent).toEqual({ type: "goTo", phase: "camp" });
  });

  it("notes the battle's gain in the aftermath", () => {
    const fought = run(mustered(ctx, camp), { type: "recordBattle", report: report(mustered(ctx, camp)) }, ctx);
    expect(headerModel(fought, ctx).fundsNote).toBe(`+${fought.lastAftermath?.fundsGained ?? 0} from this mission`);
    expect(headerModel({ ...fought, lastAftermath: null }, ctx).fundsNote).toBe("+0 from this mission");
    expect(headerModel({ ...camp, warband: { ...camp.warband, fighters: [matriarch], battlesPlayed: 1 } }, ctx).summary).toBe("1 fighter · 1 mission done");
  });
});

describe("camp screen", () => {
  it("lists the roster, hires and improvements", () => {
    const model = campModel(camp, ctx);
    expect(model.bandLabel).toBe("6 of 10 places");
    expect(model.freePlaces).toBe(4);
    expect(model.roster[0]).toMatchObject({
      recruitId: "leader",
      name: "Mother Geertruy",
      level: "Level 1",
      owed: false,
      wounds: [],
      detail: "Matriarch",
      wage: "Takes no wage",
      badge: { text: "0 XP", tone: "muted" },
      action: null,
    });
    expect(model.roster[1]?.wage).toMatch(/^Paid \d+ in camp, \d+ gold on a mission$/);
    const hireable = MAD_MEGS_MOB.recruits.filter((recruit) => recruit.hireable);
    expect(model.hires.map((h) => h.action.label)).toEqual(hireable.map((recruit) => `Hire a ${recruit.name.toLowerCase()} · ${recruit.cost} gold`));
    expect(model.legend.map((b) => b.text)).toEqual(["Roster change", "Ability", "Camp only"]);
    expect(model.hires[0]?.wage).toBe("Paid 3 in camp, 12 gold on a mission");
    expect(model.capacityLabel).toBeNull();
    expect(model.toGames.intent).toEqual({ type: "toGames" });
  });

  it("explains why an action is disabled", () => {
    const poor = campModel(withFunds(camp, 35), ctx);
    expect(poor.hires.find((h) => h.action.label.includes("brute"))?.action).toMatchObject({
      enabled: false,
      reason: `Not enough gold: it costs ${costOf("brute")} and you have 35.`,
    });
    expect(card(poor, "gaping-jaw").action).toMatchObject({ label: "Build · 160 gold", enabled: false });
    const big = run(run(run(withFunds(camp, 500), { type: "hire", recruitId: "rioter" }, ctx), { type: "hire", recruitId: "rioter" }, ctx), { type: "hire", recruitId: "rioter" }, ctx);
    expect(campModel(big, ctx).hires[0]?.action.enabled).toBe(true);
  });

  it("blocks hiring once every place is taken, and hiring and building while wages are owed", () => {
    const crowded = { ...camp, warband: { ...camp.warband, fighters: [...camp.warband.fighters, ...camp.warband.fighters.slice(1, 5).map((fighter) => ({ ...fighter, id: `${fighter.id}-twin` }))] } };
    const full = campModel(crowded, ctx);
    expect(full.freePlaces).toBe(0);
    expect(full.hires.every((hire) => !hire.action.enabled && hire.action.reason === "No free places: the warband holds 10.")).toBe(true);
    const owing = updateFighter(camp, fighterNamed(camp, "Neel Ladle").id, { owed: 9 });
    const model = campModel(owing, ctx);
    expect(model.roster.find((row) => row.name === "Neel Ladle")).toMatchObject({ owed: true, badge: { text: "Owed 9 gold", tone: "ember" } });
    expect(model.hires[0]?.action).toMatchObject({ enabled: false, reason: "Your fighters are owed 9 gold in wages: pay them first." });
    expect(card(model, "gaping-jaw").action).toMatchObject({ enabled: false, reason: "Your fighters are owed 9 gold in wages: pay them first." });
    expect(model.ledger.note).toContain("owed 9 gold");
    expect(campModel(camp, ctx).ledger.note).not.toContain("owed");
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
      detail: "Matriarch · cracked skull · lost an eye",
      wounds: ["cracked skull", "lost an eye"],
      badge: { text: "Misses 1 mission", tone: "ember" },
    });
    expect(row?.action).toMatchObject({
      label: "Heal · 75 gold",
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
      next: "Level 2: Room for three more fighters, and rioters cost 15 gold less to hire.",
      origin: "Mad Meg's mob's own",
      upkeepLabel: "Upkeep 8 a mission",
      action: { label: "Raise · 200 gold", enabled: true },
      tags: [{ text: "Roster change", tone: "green" }],
    });
    expect(card(model, "bell-of-alarms")).toMatchObject({ status: "complete", origin: "Shared", next: null, action: null });
    expect(card(model, "bell-of-alarms").tags.map((t) => t.text)).toEqual([
      "Camp only",
      "Ability · Tocsin",
      "Ability · Hidden in the crowd",
    ]);
    expect(card(model, "reliquary")).toMatchObject({
      status: "dormant",
      levelLabel: "Level 1 of 2 · dormant",
      next: "Needs Cauldron Forge, level 2.",
      upkeepLabel: "Upkeep 0 a mission",
      action: { enabled: false, reason: "Needs Cauldron Forge, level 2." },
    });
    expect(card(campModel(camp, ctx), "reliquary")).toMatchObject({
      status: "locked",
      levelLabel: "Not built",
      upkeepLabel: "Upkeep 24 a mission",
    });
    expect(card(campModel(camp, ctx), "fences-stall")).toMatchObject({
      status: "unbuilt",
      next: null,
      tags: [{ text: "Camp only" }],
    });
    expect(model.improvements.map((c) => c.improvementId)).not.toContain("drill-yard");
  });

  it("shows a building still being raised and when it will be ready", () => {
    const building = { ...camp, home: { levels: { "gaping-jaw": 1 }, building: { "gaping-jaw": 2 } } };
    expect(card(campModel(building, ctx), "gaping-jaw")).toMatchObject({
      status: "building",
      levelLabel: "Level 1 of 3 · ready after 2 missions",
      next: "Still being built: ready after 2 missions.",
      upkeepLabel: "Upkeep 0 a mission",
      action: { enabled: false, reason: "Still being built: ready after 2 missions." },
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
      "When you arrived 500",
      "Upkeep −2",
      "Building: The Gaping Jaw −160",
      `Hire Grietje −${hireCost(ctx, state, MAD_MEGS_MOB.recruits.find((recruit) => recruit.id === "rioter")!)}`,
      "Heal Mother Geertruy −50",
    ]);
    expect(ledger.total).toBe(String(state.funds));
    expect(ledger.note).toMatch(/^Each mission costs 20 gold for the buildings, and \d+–\d+ in wages by who goes\.$/);
  });

  it("shows gold added in debug mode as income, and spending as spending", () => {
    const state = run(run(camp, { type: "raise", improvementId: "gaping-jaw" }, ctx), { type: "grantFunds", amount: 100 }, ctx);
    const rows = campModel(state, ctx).ledger.rows.slice(1);
    expect(rows.map((r) => [r.amount, r.tone])).toEqual([
      ["−160", "ember"],
      ["+100", "green"],
    ]);
    expect(rows[1]?.label).not.toBe(rows[0]?.label);
    expect(campModel(state, ctx).ledger.total).toBe(String(camp.funds - 160 + 100));
  });

  it("lists the stash and blocks the muster when nobody can fight", () => {
    const stashed = { ...camp, warband: { ...camp.warband, stash: [{ lootId: "gilded-lead-cloak", amount: 2 }] } };
    expect(campModel(stashed, ctx).stash).toEqual([{ name: "Gilded lead cloak", amount: "×2" }]);
    const sick = camp.warband.fighters.reduce(
      (state, f) => updateFighter(state, f.id, { condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 } }),
      camp,
    );
    expect(boardModel(sick, ctx).missions[0]?.action).toMatchObject({ enabled: false, reason: "Nobody is fit to fight." });
  });

  it("shows a capacity budget when the home has one", () => {
    const tents = context({ ...LOOTING_HELL, home: { ...HELLMOUTH_CAMP, capacity: { name: "tents", budget: 4 } } });
    expect(campModel(newCampaign(tents), tents).capacityLabel).toBe("0 of 4 tents");
    const own = ctx.homeRulesFor(camp.warband.typeId);
    const homeRules = Object.assign(Object.create(Object.getPrototypeOf(own) as object), own, {
      capacity: () => ({ used: 1, budget: 4 }),
    }) as typeof own;
    expect(campModel(camp, { ...ctx, homeRulesFor: () => homeRules }).capacityLabel).toBe("1 of 4");
  });
});

describe("muster screen", () => {
  it("shows choices, the sealed roster and its abilities", () => {
    const state = mustered(ctx, withLevels(camp, { "cauldron-forge": 3, "bell-of-alarms": 2 }));
    const model = musterModel(state, ctx, false);
    expect(model.countLabel).toBe("6 going");
    expect(model.statHeaders).toEqual(["Move", "Toughness", "Wounds", "Size"]);
    expect(model.choices[0]).toMatchObject({
      name: "Mother Geertruy",
      figure: { role: "Matriarch" },
      wage: "No extra cost",
      checked: true,
      enabled: true,
      recovering: false,
      note: null,
    });
    expect(model.applied).toEqual([
      "Cauldron Forge: cleaver for Mother Geertruy",
      "Cauldron Forge: cleaver for Old Trui",
      "Cauldron Forge: +1 Toughness for Fat Mayken",
      "Bell of Alarms: Tocsin",
      "Bell of Alarms: Hidden in the crowd",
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
      ["Hidden in the crowd", "Bell of Alarms"],
    ]);
    expect(model.fight).toMatchObject({ enabled: true, reason: null });
  });

  it("shows the chosen mission and what it costs against what it pays", () => {
    const state = mustered(ctx, camp);
    const model = musterModel(state, ctx, false);
    expect(model.mission).toMatchObject({ missionId: state.missionId });
    expect(model.back.intent).toEqual({ type: "goTo", phase: "board" });
    expect(model.costs.lines.map((line) => line.amount)).toEqual(["69 gold", "12 gold"]);
    expect(model.costs.total).toBe("81 gold");
    const fewer = musterModel(run(state, { type: "toggleMuster", fighterId: fighterNamed(state, "Fat Mayken").id }, ctx), ctx, false);
    expect(fewer.costs.total).not.toBe(model.costs.total);
    const noMissions = context({ ...LOOTING_HELL, missions: [] });
    expect(musterModel(state, noMissions, false)).toMatchObject({ mission: null, costs: { kept: "—", keptTone: "plain" } });
  });

  it("weighs the prize against the bill as the team grows", () => {
    const [prize] = LOOTING_HELL.missions;
    const paying = (least: number, most: number) => {
      const within = context({ ...LOOTING_HELL, missions: [{ ...prize!, reward: [{ lootId: "mammons-gold", min: least, max: most }] }] });
      return musterModel(mustered(within, newCampaign(within)), within, false).costs;
    };
    // Everyone going costs 81.
    expect(paying(81, 181)).toMatchObject({ kept: "0 to 100 gold", keptTone: "green" });
    expect(paying(61, 101)).toMatchObject({ kept: "−20 to 20 gold", keptTone: "plain" });
    expect(paying(50, 50)).toMatchObject({ kept: "−31 gold", keptTone: "ember" });
  });

  it("counts a thing in the prize at what the band's fence pays for it", () => {
    const [prize] = LOOTING_HELL.missions;
    const cloak = context({ ...LOOTING_HELL, missions: [{ ...prize!, reward: [{ lootId: "gilded-lead-cloak", min: 1, max: 1 }] }] });
    const kept = (levels: Record<string, number>) => {
      const { costs } = musterModel(mustered(cloak, withLevels(newCampaign(cloak), levels)), cloak, false);
      return Number.parseInt(costs.kept, 10) + Number.parseInt(costs.total, 10);
    };
    expect(kept({})).toBe(120);
    expect(kept({ "fences-stall": 1 })).toBeGreaterThan(120);
  });

  it("labels gear abilities and unknown items", () => {
    let state = withFunds(camp, 500);
    state = run(state, { type: "hire", recruitId: "ringer" }, ctx);
    state = mustered(ctx, updateFighter(state, matriarch.id, { equipment: ["mystery"], recruitId: "ghost" }));
    const model = musterModel(state, ctx, false);
    expect(model.abilities.map((a) => a.source)).toContain("Handbell · Grietje");
    expect(model.rows[0]?.gear).toEqual([{ name: "mystery", fromHome: null }]);
    expect(model.choices[0]).toMatchObject({ figure: { role: "ghost" }, wage: "+9 gold" });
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
    expect(musterModel(state, ctx, false).choices[0]).toMatchObject({ enabled: false, recovering: true, note: "Misses 1 mission" });
    const empty = { ...state, musterSelection: [] };
    expect(musterModel(empty, ctx, false).fight).toMatchObject({
      enabled: false,
      reason: "Choose at least one fighter.",
    });
  });
});

describe("mission board", () => {
  const offered = (state: typeof camp) => boardModel(state, ctx).missions;

  it("is a screen of its own, with the way home", () => {
    const { screen } = strategicViewModel(run(camp, { type: "goTo", phase: "board" }, ctx), ctx, { notice: null, busy: false });
    expect(screen).toMatchObject({ kind: "board", heading: "Missions", back: { intent: { type: "goTo", phase: "camp" } } });
  });

  it("offers the band's missions with rough word of their guards", () => {
    const missions = offered(camp);
    expect(missions.map((m) => m.missionId)).toEqual(["toll-gate", "burning-chapel", "counting-house", "relic-procession"]);
    expect(missions[0]).toMatchObject({
      reward: ["100–160 gold"],
      guards: "Toll-imps, a handful",
      guardGroups: null,
      intel: { text: "Rough word", tone: "muted" },
      action: { label: "Choose who goes", intent: { type: "chooseMission", missionId: "toll-gate" }, enabled: true },
    });
    expect(missions[1]?.reward).toEqual(["150–240 gold", "Gilded lead cloak"]);
    expect(missions[2]?.reward).toContain("Page from a devil's ledger ×1–2");
    expect(missions.map((m) => m.guards.split(", ").at(-1))).toEqual(["a handful", "a band", "a large band", "a band"]);
  });

  it("counts the guards once a watchtower scouts them", () => {
    const [toll] = offered(withLevels(camp, { "bell-of-alarms": 1 }));
    expect(toll).toMatchObject({
      guards: "Toll-imps: 3",
      guardGroups: [{ name: "Imp", count: 3 }],
      intel: { text: "Scouted", tone: "green" },
    });
  });

  it("names a mission's reward of one thing or one exact sum plainly", () => {
    const exact = { ...LOOTING_HELL.missions[0]!, reward: [{ lootId: "mammons-gold", min: 30, max: 30 }, { lootId: "gilded-lead-cloak", min: 1, max: 1 }] };
    const single = context({ ...LOOTING_HELL, missions: [exact] });
    expect(boardModel(newCampaign(single), single).missions[0]?.reward).toEqual(["30 gold", "Gilded lead cloak"]);
  });

  it("shows whoever took over as the band's leader, still looking as they did", () => {
    const heir = fighterNamed(camp, "Old Trui");
    const led = updateFighter(camp, heir.id, { leadsAs: "leader" });
    const row = campModel(led, ctx).roster.find((candidate) => candidate.fighterId === heir.id);
    expect(row).toMatchObject({ recruitId: heir.recruitId, detail: "Matriarch", figure: { role: "Matriarch", leader: true }, wage: "Takes no wage" });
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
    expect(model.battlefield).toBe("bridge");
    expect(model.fellLabel).toBe("3 of 5 fell");
    expect(model.abilities).toEqual([{ name: "Riot", when: "round 2" }]);
    expect(model.fallen.map((f) => [f.name, f.fate, f.consequence])).toEqual([
      ["A", "dead", "Gone for good"],
      ["C", "scarred", "−1 Toughness, for good"],
      ["B", "wounded", "Misses 3 missions"],
    ]);
    expect(model.fallen.map((f) => f.gains)).toEqual([[], ["+1 experience"], ["+1 experience"]]);
    expect(model.standing.map((f) => [f.name, f.gains])).toEqual([["D", ["+3 experience", "Level up: +1 Move"]], ["E", ["+2 experience"]]]);
    expect(model.succession).toBeNull();
    expect(model.loot).toEqual([
      { name: "Mammon's gold", detail: "Into the coffer", amount: "+24" },
      { name: "Gilded lead cloak", detail: "To the stash, ×1", amount: "—" },
    ]);
    const sold = { ...record, loot: [{ lootId: "gilded-lead-cloak", amount: 2, funds: 240 }] };
    expect(aftermathModel({ ...state, lastAftermath: sold }, ctx).loot).toEqual([{ name: "Gilded lead cloak", detail: "Sold, ×2", amount: "+240" }]);
    expect(model.underdog?.amount).toBe("+15 gold");
    expect(aftermathModel({ ...state, lastAftermath: { ...record, missionId: "toll-gate", loot: [{ ...record.loot[0]!, reward: true }] } }, ctx)).toMatchObject({
      mission: "Rob the toll-gate",
      loot: [{ detail: "Mission prize · Into the coffer" }],
    });
    expect(model.upkeepNote).toMatch(/^Upkeep for this mission, \d+ gold \(wages \d+, buildings 8\), is paid at camp\.$/);
    expect(model.mission).toBeNull();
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
      battlefield: null,
    });
    const draw = { ...state, lastAftermath: { ...record, outcome: "draw" as const } };
    expect(aftermathModel(draw, ctx).summary).toBe("Drew with the Malebranche after 5 rounds.");
    const short = { ...state, lastAftermath: { ...record, rounds: 1 } };
    expect(aftermathModel(short, ctx).summary).toBe("Beat the Malebranche after 1 round.");
  });

  it("counts the missions a wound costs as the band's field hospital mends it", () => {
    const nursed = { ...withLevels(state, { "bonesetters-tent": 1 }), lastAftermath: record };
    expect(aftermathModel(nursed, ctx).fallen.find((f) => f.fate === "wounded")?.consequence).toBe("Misses 2 missions");
  });

  it("tells who is none the worse, who nobody felled, and what kind of fighter each is", () => {
    const [first] = record.fighters;
    const fighters = [{ ...first!, recruitId: "hag", injuryId: "full-recovery", died: false }];
    expect(aftermathModel({ ...state, lastAftermath: { ...record, fighters } }, ctx).fallen).toMatchObject([{ recruitId: "hag", figure: { role: "Hag" }, fate: "recovered" }]);
    const unhurt = aftermathModel({ ...state, lastAftermath: { ...record, fighters: record.fighters.slice(4) } }, ctx);
    expect(unhurt.fallen).toEqual([]);
    expect(unhurt.fellLabel).toBe("Nobody fell");
  });

  it("names the fighter who took over the band and what they are now", () => {
    const heir = fighterNamed(camp, "Old Trui");
    const succession = aftermathModel({ ...state, lastAftermath: { ...record, newLeaderId: heir.id } }, ctx).succession;
    expect(succession?.title).toContain("Old Trui");
    expect(succession?.title).toContain("Matriarch");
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
    expect(model.header.steps.map((s) => s.label)).toEqual(["Judgement", "Devotion", "Callings", "Procession", "Battle"]);
    expect(model.screen.kind === "camp" && model.screen.legend[2]?.text).toBe("Devotion only");
  });
});
