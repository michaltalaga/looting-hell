import { describe, expect, it } from "vitest";
import type { CampaignContext } from "../../../src/application/campaignContext";
import { dangerOf, MOST_DANGER } from "../../../src/application/danger";
import { addFunds, debugModel, STANDARD_DEBUG_TOOLS } from "../../../src/application/debug/debugTools";
import { IMPROVEMENT_TOOLS } from "../../../src/application/debug/improvementTools";
import { aftermathModel } from "../../../src/application/presenters/aftermathModel";
import { boardModel } from "../../../src/application/presenters/boardModel";
import { campModel } from "../../../src/application/presenters/campModel";
import { fighterInBattle } from "../../../src/application/presenters/fighterInBattle";
import { fundsModel } from "../../../src/application/presenters/fundsModel";
import { mapModel } from "../../../src/application/presenters/mapModel";
import { musterModel } from "../../../src/application/presenters/musterModel";
import { strategicViewModel } from "../../../src/application/presenters/strategicViewModel";
import { describeRefusal, money, plural, signed } from "../../../src/application/presenters/words";
import { hireCost, upkeepBill } from "../../../src/application/queries";
import type { CampScreenModel } from "../../../src/application/view/viewModel";
import type { AftermathRecord } from "../../../src/domain/model/aftermath";
import { raidsOf } from "../../../src/domain/model/hell";
import type { HellLevel } from "../../../src/domain/model/hell";
import type { LootDefinition } from "../../../src/domain/model/loot";
import type { Refusal } from "../../../src/domain/model/refusal";
import type { Stats } from "../../../src/domain/model/stats";
import { billTotal } from "../../../src/domain/rules/ruleset";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";
import { context, fighterNamed, inPhase, mustered, needing, newCampaign, report, run, updateFighter, withFunds, withLevels } from "../support/fixtures";

const ctx = context();
/** The same game, but that the Reliquary needs the forge. */
const strict = context(needing("reliquary", { improvementId: "cauldron-forge", level: 2 }));
const camp = newCampaign(ctx);
const matriarch = fighterNamed(camp, "Mother Geertruy");
const costOf = (recruitId: string) => MAD_MEGS_MOB.recruits.find((recruit) => recruit.id === recruitId)!.cost;
const namesOf = (things: readonly { readonly name: string }[] | undefined) => things?.map(({ name }) => name);
const hireOf = (model: CampScreenModel, id: string) => model.hires.find((hire) => hire.id === id)!;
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
    [{ code: "insufficientFunds", cost: 40, balance: 10 }, "Too dear: it costs 40 gold and you have 10 gold."],
    [{ code: "maxLevel" }, "Already at its highest level."],
    [{ code: "prerequisite", improvementId: "cauldron-forge", level: 2 }, "Needs Cauldron Forge, level 2."],
    [{ code: "exclusive", groupId: "g", takenBy: "unknown-place" }, "Ruled out by unknown-place."],
    [{ code: "capacity", needed: 2, free: 1 }, "Needs 2 capacity; 1 free."],
    [{ code: "underConstruction", improvementId: "gaping-jaw", missionsLeft: 2 }, "Still being built: ready after 2 missions."],
    [{ code: "unknownMission", missionId: "moon" }, "That mission isn't on offer."],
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
    [{ code: "notBuilt", improvementId: "gaping-jaw" }, "The Gaping Jaw isn't built."],
    [{ code: "rosterFull", capacity: 10 }, "No free places: the warband holds 10."],
    [{ code: "wagesOwed", amount: 30 }, "Your fighters are owed 30 gold in wages: pay them first."],
  ];

  it.each(refusals)("describes %o", (refusal, text) => {
    expect(describeRefusal(refusal, camp, ctx)).toBe(text);
  });
});

describe("funds", () => {
  it("tells what the band has, and where it came from and went", () => {
    const funds = fundsModel(camp, ctx);
    expect(funds).toMatchObject({ amount: "500", currency: "gold", ledger: { total: "500 gold" }, stash: [] });
  });

  it("tells what a turn costs with nobody sent out: the buildings' keep and the wages of those who stay, no mission's", () => {
    const withTavern = withLevels(camp, { "gaping-jaw": 1 });
    const everyoneStays = upkeepBill(ctx, withTavern, []);
    expect(everyoneStays.buildings).toBeGreaterThan(0);
    expect(everyoneStays.wages).toBeGreaterThan(0);
    const cost = { amount: signed(-billTotal(everyoneStays)), tone: "ember" };
    expect(fundsModel(withTavern, ctx).perTurn).toMatchObject(cost);
    expect(fundsModel(mustered(ctx, withTavern), ctx).perTurn).toMatchObject(cost);
  });

  it("has no ledger after a battle until the takings are entered at home", () => {
    const fought = run(mustered(ctx, camp), { type: "recordBattle", report: report(mustered(ctx, camp)) }, ctx);
    expect(fundsModel(fought, ctx).ledger).toBeNull();
    expect(fundsModel(run(fought, { type: "enterCamp" }, ctx), ctx).ledger).not.toBeNull();
  });
});

describe("camp screen", () => {
  it("lists the roster, hires and improvements", () => {
    const model = campModel(camp, ctx);
    expect(model.bandLabel).toBe("6 of 10 places");
    expect(model.roster[0]).toMatchObject({
      recruitId: "leader",
      name: "Mother Geertruy",
      level: "Level 1",
      owed: false,
      wounds: [],
      detail: "Matriarch",
      wage: "Takes no wage",
      badge: null,
      progress: [{ id: "level", text: "1" }, { id: "experience", text: "0" }],
      action: null,
    });
    expect(model.roster[1]?.wage).toMatch(/^Paid \d+ gold in camp, \d+ on a mission$/);
    const hireable = MAD_MEGS_MOB.recruits.filter((recruit) => recruit.hireable);
    expect(model.hires.map(({ price, fighter }) => [fighter.name, price, fighter.action.label])).toEqual(hireable.map(({ name, cost }) => [name, `${cost} gold`, `Hire · ${cost} gold`]));
  });

  it("tells all there is of somebody to hire before they are hired", () => {
    const ringer = MAD_MEGS_MOB.recruits.find(({ id }) => id === "ringer")!;
    const { fighter } = hireOf(campModel(camp, ctx), "ringer");
    expect(fighter).toMatchObject({ recruitId: "ringer", level: "Level 1", wounds: [], recovering: false, dead: false, badge: null, statuses: [], action: { intent: { type: "hire", recruitId: "ringer" }, enabled: true } });
    expect(fighter.wage).toMatch(/^Paid \d+ gold in camp, \d+ on a mission$/);
    expect(fighter.facts?.stats.map(({ text }) => text)).toEqual(ctx.ruleset.stats.map(({ id, unit }) => `${ringer.stats[id]}${unit ? ` ${unit}` : ""}`));
    expect(namesOf(fighter.facts?.weapons)).toEqual(["Handbell"]);
    expect(fighter.facts?.abilities.map(({ name }) => name), "what their bell can do").toEqual(["Ring the bell"]);
    const hired = run(camp, { type: "hire", recruitId: "ringer" }, ctx).warband.fighters.at(-1)!;
    expect(campModel({ ...camp, warband: { ...camp.warband, fighters: [hired] } }, ctx).roster[0], "paid what the card said").toMatchObject({ level: fighter.level, wage: fighter.wage });
  });

  it("tells of the band's own what they would bring into a battle by themselves, as of those to hire", () => {
    const equipped = withLevels(camp, { "cauldron-forge": 3 });
    const rows = campModel(equipped, ctx).roster;
    expect(rows.map(({ facts }) => facts?.stats.map(({ text }) => Number.parseFloat(text)))).toEqual(equipped.warband.fighters.map(({ stats }) => ctx.ruleset.stats.map(({ id }) => stats[id])));
    expect(namesOf(rows.find(({ name }) => name === "Old Trui")?.facts?.weapons)).toEqual(["Ladle"]);
  });

  it("tells of each weapon what it does, but for what is seldom decided by, and counts no armour among them", () => {
    const { weapons } = campModel(camp, ctx).roster[0]!.facts!;
    expect(namesOf(weapons)).toEqual(["Sword", "Frying pan"]);
    const { points, damage, mostDamage } = LOOTING_HELL.equipment.find(({ id }) => id === "frying-pan")!.weapon!;
    expect(weapons[1]).toMatchObject({ equipmentId: "frying-pan", name: "Frying pan" });
    // Nothing of an arm's length, which is as with every weapon in the hand, nor of the noise.
    expect(weapons[1]?.stats.map(({ id, text }) => [id, text])).toEqual([["points", String(points)], ["damage", `${damage}–${mostDamage}`]]);
  });

  it("tells how far a weapon shoots, and says what each number is for", () => {
    const { facts } = hireOf(campModel(camp, ctx), "archer").fighter;
    const [bow] = facts?.weapons ?? [];
    expect(bow?.stats.map(({ id }) => id)).toEqual(["points", "damage", "range"]);
    expect(bow?.stats.at(-1)?.text).toMatch(/^\d+ m$/u);
    expect(facts?.stats.every(({ about }) => about)).toBe(true);
  });

  it("tell what the armour somebody wears does, beside what they can do, and nothing where it does nothing of a kind", () => {
    const themeWith = (armour: Stats): CampaignContext => ({ ...ctx, theme: { ...ctx.theme, equipment: [...ctx.theme.equipment, { id: "lid", name: "Pot lid", armour }] } });
    const wearing = (armour: Stats) => campModel({ ...camp, warband: { ...camp.warband, fighters: camp.warband.fighters.map((fighter) => ({ ...fighter, equipment: ["lid"] })) } }, themeWith(armour)).roster[0]!.facts!;
    const [heavy, light] = [wearing({ armour: 7, burden: 2 }), wearing({ armour: 7, burden: 0 })].map(({ abilities }) => abilities.find(({ name }) => name === "Pot lid")!.rule) as [string, string];
    expect(heavy).toMatch(/^7 .*, 2 /u);
    expect(heavy.startsWith(light.slice(0, -1))).toBe(true);
    expect(wearing({ armour: 7, burden: 2 }).weapons).toEqual([]);
  });

  it("says who went to the last battle, and which that was, once the band is home from it", () => {
    expect(campModel(camp, ctx).lastBattle).toEqual({ id: null, team: [], relic: null, haul: null });
    const sent = mustered(ctx, camp);
    const home = run(run(sent, { type: "recordBattle", report: report(sent) }, ctx), { type: "enterCamp" }, ctx);
    const { id, team } = campModel(home, ctx).lastBattle;
    expect(id).toBe(home.lastAftermath!.reportId);
    expect(team.toSorted()).toEqual(home.lastAftermath!.fighters.map(({ fighterId }) => fighterId).toSorted());
    expect(team.length).toBeGreaterThan(0);
  });

  it("says what the last battle brought, who had it on them, and who comes for what they asked for", () => {
    const fighterId = camp.warband.fighters[0]!.id;
    const lastAftermath = {
      reportId: "r",
      opponentName: "the guards",
      outcome: "won" as const,
      rounds: 3,
      locationTag: null,
      missionId: "sunken-farm",
      underdog: null,
      abilitiesUsed: [],
      fundsGained: 84,
      fighters: [{ fighterId, name: "A", takenOutBy: null, injuryId: null, died: false, experienceGained: 1, advances: [] }],
      loot: [{ lootId: "mammons-gold", amount: 20, funds: 24, reward: true }, { lootId: "painting", amount: 1, funds: 60, by: fighterId }],
    };
    expect(campModel({ ...camp, lastAftermath }, ctx).lastBattle.haul).toMatchObject({
      loot: [{ detail: "Mission prize · Into the coffer", isPay: true }, { lootId: "painting", by: fighterId, isPay: false }],
      client: { villagerId: "goosewife", isServed: true, takes: { propId: "iron-strongbox", broughtBy: null } },
      currency: "gold",
    });
  });

  it("explains why an action is disabled", () => {
    const poor = campModel(withFunds(camp, 35), ctx);
    expect(hireOf(poor, "brute").fighter.action).toMatchObject({
      enabled: false,
      reason: `Too dear: it costs ${costOf("brute")} gold and you have 35 gold.`,
    });
    expect(card(poor, "gaping-jaw").action).toMatchObject({ label: "Build · 160 gold", enabled: false });
    const big = run(run(run(withFunds(camp, 500), { type: "hire", recruitId: "rioter" }, ctx), { type: "hire", recruitId: "rioter" }, ctx), { type: "hire", recruitId: "rioter" }, ctx);
    expect(campModel(big, ctx).hires[0]?.fighter.action.enabled).toBe(true);
  });

  it("blocks hiring once every place is taken, and hiring and building while wages are owed", () => {
    const crowded = { ...camp, warband: { ...camp.warband, fighters: [...camp.warband.fighters, ...camp.warband.fighters.slice(1, 5).map((fighter) => ({ ...fighter, id: `${fighter.id}-twin` }))] } };
    const full = campModel(crowded, ctx);
    expect(full.bandLabel).toBe("10 of 10 places");
    expect(full.hires.every(({ fighter: { action } }) => !action.enabled && action.reason === "No free places: the warband holds 10.")).toBe(true);
    const owing = updateFighter(camp, fighterNamed(camp, "Neel Ladle").id, { owed: 9 });
    const model = campModel(owing, ctx);
    expect(model.roster.find((row) => row.name === "Neel Ladle")).toMatchObject({ owed: true, badge: { text: "Owed 9 gold", tone: "ember" } });
    expect(model.hires[0]?.fighter.action).toMatchObject({ enabled: false, reason: "Your fighters are owed 9 gold in wages: pay them first." });
    expect(card(model, "gaping-jaw").action).toMatchObject({ enabled: false, reason: "Your fighters are owed 9 gold in wages: pay them first." });
    expect(fundsModel(owing, ctx).ledger?.note).toContain("owed 9 gold");
    expect(fundsModel(camp, ctx).ledger?.note).not.toContain("owed");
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
      detail: "Matriarch",
      wounds: ["cracked skull", "lost an eye"],
      lastingInjuries: ["lost-eye"],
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

  it("shows one of the dead as they stood before the wound they died of, but with what had stayed with them for good", () => {
    const { fighters: [leader, second, ...others] } = camp.warband;
    const buried = { ...second!, condition: { kind: "recovering" as const, injuryId: "cracked-skull", battlesToMiss: 1 }, lastingInjuries: ["lost-eye"] };
    const { dead } = campModel({ ...camp, warband: { ...camp.warband, fighters: [leader!, ...others], dead: [buried] } }, ctx);
    expect(dead).toMatchObject([{ fighterId: second!.id, dead: true, recovering: false, lastingInjuries: ["lost-eye"], action: null }]);
    expect(dead[0]!.wounds).toHaveLength(1);
  });

  it("shows each improvement's status, level and next step", () => {
    const home = withLevels(camp, { "gaping-jaw": 1, "bell-of-alarms": 2, "cauldron-forge": 1, reliquary: 1 });
    const model = campModel(home, strict);
    expect(card(model, "gaping-jaw")).toMatchObject({
      status: "built",
      levelLabel: "Level 1 of 3",
      next: "Level 2: Room for three more fighters, and rioters cost 15 gold less to hire.",
      upkeepLabel: "Upkeep 8 gold a mission",
      action: { label: "Upgrade · 200 gold", enabled: true },
    });
    expect(card(model, "bell-of-alarms")).toMatchObject({ status: "complete", next: null, action: null });
    expect(card(model, "reliquary")).toMatchObject({
      status: "dormant",
      levelLabel: "Level 1 of 2 · dormant",
      next: "Needs Cauldron Forge, level 2.",
      upkeepLabel: "Upkeep 0 gold a mission",
      action: { enabled: false, reason: "Needs Cauldron Forge, level 2." },
    });
    expect(card(campModel(camp, strict), "reliquary")).toMatchObject({
      status: "locked",
      levelLabel: "Not built",
      upkeepLabel: "Upkeep 24 gold a mission",
    });
    expect(card(campModel(camp, ctx), "fences-stall")).toMatchObject({
      status: "unbuilt",
      next: null,
    });
    expect(model.improvements.map((c) => c.improvementId)).not.toContain("drill-yard");
  });

  it("offers to tear down what is built, says what it brings and warns of what else goes with it", () => {
    const home = withLevels(camp, { "gaping-jaw": 2, "cauldron-forge": 2, reliquary: 1 });
    const model = campModel(home, strict);
    const { tearDown } = card(model, "gaping-jaw");
    expect(tearDown?.action).toMatchObject({ intent: { type: "tearDown", improvementId: "gaping-jaw" }, enabled: true });
    const salvage = run(home, tearDown!.action.intent as { type: "tearDown"; improvementId: string }, ctx).funds - home.funds;
    expect(tearDown?.action.label).toContain(`+${salvage} gold`);
    expect(tearDown?.warning, "nothing else goes with it").toBeNull();
    expect(card(model, "bell-of-alarms").tearDown, "it isn't built").toBeNull();

    // The Reliquary needs the forge; the forge needs nothing.
    expect(card(model, "cauldron-forge").tearDown?.warning).toContain("Reliquary");
    expect(card(model, "reliquary").tearDown?.warning).toBeNull();
    expect(card(campModel(withLevels(camp, { "cauldron-forge": 1, reliquary: 1 }), strict), "cauldron-forge").tearDown?.warning, "it is of no use already").toBeNull();

    const crowd = Array.from({ length: MAD_MEGS_MOB.baseCapacity + 1 }, (_, index) => ({ ...matriarch, id: `twin-${index}` }));
    const crowded = campModel({ ...home, warband: { ...home.warband, fighters: crowd } }, ctx);
    expect(card(crowded, "gaping-jaw").tearDown?.warning).toContain(`${MAD_MEGS_MOB.baseCapacity} places for ${crowd.length} fighters`);
    expect(card(crowded, "reliquary").tearDown?.warning, "it houses nobody").toBeNull();

    const divine = context(DIVINE);
    const sworn = campModel(run(newCampaign(divine), { type: "raise", improvementId: "patron-of-war" }, divine), divine);
    expect(card(sworn, "patron-of-war").tearDown?.action.label, "nothing of it can be sold").not.toContain("favour");
  });

  it("says which relics lie in the building that keeps them, in the order they came in, once it is built", () => {
    const stash = [{ lootId: "feather-of-gabriel", amount: 1 }, { lootId: "toe-of-st-servatius", amount: 2 }];
    const pious = { ...camp, warband: { ...camp.warband, stash } };
    const relicsIn = (state: typeof camp, id = "reliquary") => card(campModel(state, ctx), id).relics.map(({ lootId }) => lootId);
    expect(relicsIn(withLevels(pious, { reliquary: 1 }))).toEqual(["feather-of-gabriel", "toe-of-st-servatius", "toe-of-st-servatius"]);
    expect(relicsIn(withLevels(camp, { reliquary: 1 }))).toEqual([]);
    expect(relicsIn(pious), "it isn't built").toEqual([]);
    expect(relicsIn(withLevels(pious, { reliquary: 1, "gaping-jaw": 1 }), "gaping-jaw"), "it keeps none").toEqual([]);
  });

  it("says of each relic kept what it opens, as far as the band knows, and nothing of a level it hasn't found the way to", () => {
    const [next, further] = LOOTING_HELL.hell!.slice(1) as [HellLevel, HellLevel];
    const keeping = (lootId: string, waysOpened: readonly string[] = []) => ({ ...camp, warband: { ...camp.warband, stash: [{ lootId, amount: 1 }], waysOpened } });
    const opens = (state: typeof camp) => card(campModel(withLevels(state, { reliquary: 1 }), ctx), "reliquary").relics.map((relic) => relic.opens)[0]!;
    const [toe, arrow] = [next, further].map(({ barrier }) => barrier!.lootId) as [string, string];
    const told = [opens(keeping(toe)), opens(keeping(arrow)), opens(keeping(toe, [next.id])), opens(keeping(arrow, [next.id]))];
    expect(new Set(told.slice(0, 3)).size, "one that fits, one nobody knows, and one that has been used").toBe(3);
    expect(told[3], "the way that it opens is the next one now").toBe(told[0]);
    expect(told[2]).toContain(next.name);
    for (const words of [told[0], told[1], told[3]]) for (const { name } of [next, further]) expect(words).not.toContain(name);
  });

  it("tells each relic's story, as it is written with the loot, and none where nothing is written", () => {
    const [toe] = LOOTING_HELL.loot.filter(({ kept }) => kept) as [LootDefinition];
    const { story, ...untold } = toe;
    const storyOf = (relic: LootDefinition) => {
      const told = context({ ...LOOTING_HELL, loot: LOOTING_HELL.loot.map((one) => (one.id === toe.id ? relic : one)) });
      const kept = { ...camp, warband: { ...camp.warband, stash: [{ lootId: toe.id, amount: 1 }] } };
      return card(campModel(withLevels(kept, { reliquary: 1 }), told), "reliquary").relics[0]!.story;
    };
    expect(storyOf(toe)).toBe(story);
    expect(storyOf(untold)).toBeNull();
    expect(storyOf({ ...toe, story: "" }), "emptied in the editor").toBeNull();
  });

  it("offers to have a building gone only to whoever may, and only one that is built", () => {
    const tools = (model: CampScreenModel, id: string) => card(model, id).tools.map(({ intent }) => intent);
    const tester = campModel(camp, ctx, { improvementTools: IMPROVEMENT_TOOLS });
    expect(tools(tester, "bonesetters-tent")).toEqual([{ type: "removeImprovement", improvementId: "bonesetters-tent" }]);
    expect(tools(tester, "gaping-jaw")).toEqual([]);
    expect(tools(campModel(camp, ctx), "bonesetters-tent")).toEqual([]);
  });

  it("shows a building still being raised and when it will be ready", () => {
    const building = { ...camp, home: { levels: { "gaping-jaw": 1 }, building: { "gaping-jaw": 2 } } };
    expect(card(campModel(building, ctx), "gaping-jaw")).toMatchObject({
      status: "building",
      levelLabel: "Level 1 of 3 · ready after 2 missions",
      next: "Still being built: ready after 2 missions.",
      upkeepLabel: "Upkeep 0 gold a mission",
      action: { enabled: false, reason: "Still being built: ready after 2 missions." },
    });
  });

  it("says how much of a building is up: more with every mission, some of it at once, and all of it once it is ready", () => {
    const raised = (missionsLeft: number) => card(campModel({ ...camp, home: { levels: { "gaping-jaw": 1 }, building: missionsLeft > 0 ? { "gaping-jaw": missionsLeft } : {} } }, ctx), "gaping-jaw").raised;
    // One that takes two missions, as told from how many are left when it was only just ordered.
    expect(raised(2)).toBeGreaterThan(0);
    expect(raised(1)).toBeGreaterThan(raised(2));
    expect(raised(1)).toBeLessThan(1);
    expect(raised(0)).toBe(1);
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
    const ledger = fundsModel(state, ctx).ledger!;
    expect(ledger.rows.map((r) => `${r.label} ${r.amount}`)).toEqual([
      "When you arrived 500 gold",
      "Upkeep −2 gold",
      "Building: The Gaping Jaw −160 gold",
      `Hire Grietje −${hireCost(ctx, state, MAD_MEGS_MOB.recruits.find((recruit) => recruit.id === "rioter")!)} gold`,
      "Heal Mother Geertruy −50 gold",
    ]);
    expect(ledger.total).toBe(`${state.funds} gold`);
    expect(ledger.note).toMatch(/^Each mission costs 20 gold for the buildings, and \d+–\d+ gold in wages by who goes\.$/);
  });

  it("shows gold added in debug mode as income, and spending as spending", () => {
    const state = run(run(camp, { type: "raise", improvementId: "gaping-jaw" }, ctx), { type: "grantFunds", amount: 100 }, ctx);
    const rows = fundsModel(state, ctx).ledger!.rows.slice(1);
    expect(rows.map((r) => [r.amount, r.tone])).toEqual([
      ["−160 gold", "ember"],
      ["+100 gold", "green"],
    ]);
    expect(rows[1]?.label).not.toBe(rows[0]?.label);
    expect(fundsModel(state, ctx).ledger!.total).toBe(`${camp.funds - 160 + 100} gold`);
  });

  it("enters what a building torn down brought as income of its own", () => {
    const built = run(camp, { type: "raise", improvementId: "gaping-jaw" }, ctx);
    const ledger = fundsModel(run(built, { type: "tearDown", improvementId: "gaping-jaw" }, ctx), ctx).ledger!;
    const [spent, gained] = ledger.rows.slice(1);
    expect(gained).toMatchObject({ tone: "green", label: expect.stringContaining("The Gaping Jaw") as string });
    expect(gained?.label).not.toBe(spent?.label);
  });

  it("lists the stash and blocks the muster when nobody can fight", () => {
    const stashed = { ...camp, warband: { ...camp.warband, stash: [{ lootId: "gilded-lead-cloak", amount: 2 }] } };
    expect(fundsModel(stashed, ctx).stash).toEqual([{ name: "Gilded lead cloak", amount: "×2" }]);
    const sick = camp.warband.fighters.reduce(
      (state, f) => updateFighter(state, f.id, { condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 } }),
      camp,
    );
    expect(boardModel(withLevels(sick, { reliquary: 1 }), ctx).missions[0]?.action).toMatchObject({ enabled: false, reason: "Nobody is fit to fight." });
  });
});

describe("a fighter's card during a battle", () => {
  const forged = withLevels(camp, { "cauldron-forge": 3 });
  const inBattle = (name: string, state = mustered(ctx, forged)) => fighterInBattle(fighterNamed(state, name).id, state, ctx);

  it("is their card in camp with the numbers and gear they fight with, what the home adds among them, and nothing to do", () => {
    const { facts: _, ...inCamp } = campModel(forged, ctx).roster.find(({ name }) => name === "Old Trui")!;
    expect(inBattle("Old Trui")).toMatchObject({ ...inCamp, action: null, wage: "" });
    expect(namesOf(inBattle("Old Trui")?.facts?.weapons)).toEqual(["Ladle", "Cleaver"]);
    expect(inBattle("Fat Mayken")?.facts?.stats.filter(({ boosted }) => boosted)).toEqual([expect.objectContaining({ id: "wounds", label: "HP", text: String(fighterNamed(camp, "Fat Mayken").stats["wounds"]! + 6) })]);
  });

  it("is only for those who were sent", () => {
    const sent = mustered(ctx, forged);
    const without = run(sent, { type: "toggleMuster", fighterId: fighterNamed(sent, "Old Trui").id }, ctx);
    expect(inBattle("Old Trui", without)).toBeNull();
    expect(inBattle("Fat Mayken", without)).not.toBeNull();
    expect(fighterInBattle("somebody else", sent, ctx)).toBeNull();
  });
});

describe("muster screen", () => {
  it("shows choices, the sealed roster and its abilities", () => {
    const armed = updateFighter(camp, fighterNamed(camp, "Mother Geertruy").id, { equipment: ["frying-pan", "cleaver", "breastplate"] });
    const state = mustered(ctx, withLevels(armed, { "cauldron-forge": 3, "bell-of-alarms": 2 }));
    const model = musterModel(state, ctx, false);
    expect(model.ask).toBeNull();
    expect(model.statHeaders).toEqual(ctx.ruleset.stats.map(({ label }) => label));
    expect(model.choices[0]).toMatchObject({
      name: "Mother Geertruy",
      figure: { role: "Matriarch" },
      wage: "No extra cost",
      checked: true,
      enabled: true,
      recovering: false,
      note: null,
      gear: ["Frying pan", "Cleaver", "Breastplate"],
    });
    expect(model.applied).toEqual([
      "Cauldron Forge: cleaver for Old Trui",
      "Cauldron Forge: cleaver for Kaat the Sack",
      "Cauldron Forge: +6 HP for Fat Mayken",
      "Bell of Alarms: Tocsin",
      "Bell of Alarms: Hidden in the crowd",
    ]);
    const mayken = model.rows.find((r) => r.name === "Fat Mayken");
    expect(mayken?.values.map((v) => `${v.text}${v.boosted ? "*" : ""}`)).toEqual(ctx.ruleset.stats.map(({ id, unit }) => (id === "wounds" ? `${fighterNamed(camp, "Fat Mayken").stats[id]! + 6}*` : `${fighterNamed(camp, "Fat Mayken").stats[id]}${unit ? ` ${unit}` : ""}`)));
    // The leader has a cleaver of her own, so none is made for her.
    expect(model.rows.slice(0, 2).map((row) => row.gear)).toEqual([
      ["Frying pan", "Cleaver", "Breastplate"].map((name) => ({ name, fromHome: null })),
      [{ name: "Ladle", fromHome: null }, { name: "Cleaver", fromHome: "Cauldron Forge" }],
    ]);
    // An ability several fighters have is one card, naming the first of them.
    expect(model.abilities.map((a) => [a.name, a.source])).toEqual([
      ["Riot", "Warband"],
      ["Light fingers", "Warband"],
      ["In the thick of it", "Mother Geertruy"],
      ["Meg's Boing", "Mother Geertruy"],
      ["Boing", "Frying pan · Mother Geertruy and 2 others"],
      ["Deep cut", "Cleaver · Mother Geertruy and 1 other"],
      ["Knocks back", "Mallet · Fat Mayken"],
      ["Tocsin", "Bell of Alarms"],
      ["Hidden in the crowd", "Bell of Alarms"],
    ]);
    expect(model.fight).toMatchObject({ enabled: true, reason: null });
  });

  it("tells what somebody would be in the battle, with what the home adds, whether they are sent or not", () => {
    const state = mustered(ctx, withLevels(camp, { "cauldron-forge": 3 }));
    const mayken = fighterNamed(state, "Fat Mayken").id;
    const statsIn = (now: typeof state) => musterModel(now, ctx, false).choices.find(({ fighterId }) => fighterId === mayken)?.stats;
    expect(statsIn(state)?.map(({ label }) => label)).toEqual(ctx.ruleset.stats.map(({ label }) => label));
    expect(statsIn(state)?.filter(({ boosted }) => boosted).map(({ id }) => id)).toEqual(["wounds"]);
    expect(statsIn(run(state, { type: "toggleMuster", fighterId: mayken }, ctx))).toEqual(statsIn(state));
  });

  it("shows the chosen mission and what it costs against what it pays", () => {
    const state = mustered(ctx, camp);
    const model = musterModel(state, ctx, false);
    expect(model.mission).toMatchObject({ missionId: state.missionId });
    expect(model.toCamp).toMatchObject({ intent: { type: "goTo", phase: "camp" }, enabled: true });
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
      toCamp: { enabled: false },
    });
    expect(musterModel(state, ctx, false).choices[0]).toMatchObject({ enabled: false, recovering: true, note: "Misses 1 mission" });
    const empty = { ...state, musterSelection: [] };
    expect(musterModel(empty, ctx, false).fight).toMatchObject({
      enabled: false,
      reason: "Choose at least one fighter.",
    });
  });
});

describe("the map of hell", () => {
  const level = (state: typeof camp, id: string) => mapModel(state, ctx).levels.find(({ levelId }) => levelId === id)!;
  const having = (more: Partial<typeof camp.warband>) => ({ ...camp, warband: { ...camp.warband, ...more } });
  const found = having({ missionsDone: ["toll-gate", "cold-ovens"] });
  const keeping = having({ stash: [{ lootId: "toe-of-st-servatius", amount: 1 }] });
  const inTheStorm = having({ waysOpened: ["the-storm"] });

  it("is looked at in the camp, from the gate down, and there is none in a theme without a hell", () => {
    const { screen } = strategicViewModel(run(camp, { type: "goTo", phase: "map" }, ctx), ctx, { notice: null, busy: false });
    expect(screen).toMatchObject({ kind: "map", camp: campModel(camp, ctx), back: { intent: { type: "goTo", phase: "camp" } } });
    const divine = context(DIVINE);
    expect(campModel(newCampaign(divine), divine).toMap).toBeNull();
  });

  it("tells nothing of the levels that aren't open, neither what they are called nor how many there are", () => {
    for (const state of [camp, found, keeping]) {
      const { levels, below } = mapModel(state, ctx);
      expect(levels.map(({ levelId }) => levelId)).toEqual(["outskirts"]);
      const told = JSON.stringify([below, boardModel(state, ctx).missions]);
      for (const { name, about } of LOOTING_HELL.hell!.slice(1)) for (const secret of [name, about]) expect(told).not.toContain(secret);
    }
    expect(mapModel(inTheStorm, ctx).levels.map(({ levelId }) => levelId)).toEqual(["outskirts", "the-storm"]);
    expect(level(inTheStorm, "the-storm").districts.length).toBeGreaterThan(0);
  });

  it("tells which relic the way further down takes only once that is found, and so does the sheet of the mission that has it", () => {
    const opening = (state: typeof camp) => boardModel(state, ctx).missions.filter(({ opens }) => opens !== null);
    expect(mapModel(camp, ctx).below).toMatchObject({ levelId: "the-storm", way: null });
    expect(opening(camp)).toEqual([]);
    const [toe] = opening(found);
    expect(toe?.missionId).toBe("relic-procession");
    const way = mapModel(found, ctx).below?.way;
    expect(way).toMatchObject({ key: { lootId: "toe-of-st-servatius", name: LOOTING_HELL.loot.find(({ id }) => id === "toe-of-st-servatius")!.name, isKept: false }, open: { enabled: false } });
    expect(way?.where).toContain(toe?.name);
    // Nothing on the board opens the next one yet.
    const next = mapModel(having({ waysOpened: ["the-storm"], missionsDone: raidsOf(LOOTING_HELL.hell!).map(({ id }) => id) }), ctx).below?.way;
    expect(next?.key.lootId).toBe("arrow-of-st-sebastian");
    expect(next?.where).not.toContain(toe?.name);
  });

  it("offers to open the way to whoever keeps the relic, and has none left at the bottom of hell", () => {
    expect(mapModel(keeping, ctx).below?.way).toMatchObject({ key: { isKept: true }, where: null, open: { enabled: true, intent: { type: "openWay", levelId: "the-storm" } } });
    expect(mapModel(having({ waysOpened: LOOTING_HELL.hell!.map(({ id }) => id) }), ctx).below).toBeNull();
  });

  it("goes on from the first level for a band whose way led to one that hell has no more, with the relic that opened it", () => {
    const before = having({ waysOpened: ["dis"], stash: [{ lootId: "toe-of-st-servatius", amount: 1 }], missionsDone: ["counting-house"] });
    const { levels, below } = mapModel(before, ctx);
    expect(levels.map(({ levelId }) => levelId)).toEqual(["outskirts"]);
    expect(below?.way?.open).toMatchObject({ enabled: true, intent: { type: "openWay", levelId: "the-storm" } });
  });

  it("shows what is to be had in a district, and how dangerous it is, which grows with its guards", () => {
    for (const { raid, danger, name } of level(camp, "outskirts").districts) {
      expect(raid.reward, name).toEqual([expect.stringMatching(/^about \d+ gold$/)]);
      expect(danger.marks, name).toBeGreaterThanOrEqual(1);
      expect(danger.marks, name).toBeLessThanOrEqual(danger.of);
    }
    const guardedBy = (count: number) => dangerOf({ name: "Imps", groups: [{ foe: "imp", count }] }, ctx);
    const grown = [1, 4, 8, 40].map(guardedBy);
    expect(grown).toEqual(grown.toSorted((a, b) => a - b));
    expect([grown.at(0), grown.at(-1)]).toEqual([1, MOST_DANGER]);
  });

  it("sets what a raid may bring against what it costs, while a band is picked for it", () => {
    const { raid } = level(camp, "outskirts").districts[0]!;
    const { costs } = musterModel(run(camp, { type: "chooseMission", missionId: raid.missionId }, ctx), ctx, false);
    const due = Number.parseInt(costs.total, 10);
    const [worth] = raid.reward.map((words) => Number(/\d+/.exec(words)?.[0]));
    expect(costs.kept).toBe(`about ${worth! - due} gold`);
  });
});

describe("mission board", () => {
  const offered = (state: typeof camp) => boardModel(state, ctx).missions;

  it("is read in the camp, whose own board shows the same missions, with the way back", () => {
    const { screen } = strategicViewModel(run(camp, { type: "goTo", phase: "board" }, ctx), ctx, { notice: null, busy: false });
    expect(screen).toMatchObject({ kind: "board", heading: "Missions", camp: campModel(camp, ctx), back: { intent: { type: "goTo", phase: "camp" } } });
    expect(campModel(camp, ctx).missions.map(({ missionId }) => missionId)).toEqual(offered(camp).map(({ missionId }) => missionId));
  });

  it("offers the band's missions with rough word of their guards", () => {
    const missions = offered(camp);
    expect(missions.map((m) => m.missionId)).toEqual(["relic-procession", "burning-chapel", "sunken-farm"]);
    expect(missions[1]).toMatchObject({
      reward: ["150–240 gold", "Gilded lead cloak"],
      guards: "the hypocrites' procession, a band",
      guardGroups: null,
      intel: { text: "Rough word", tone: "muted" },
      action: { intent: { type: "chooseMission", missionId: "burning-chapel" }, enabled: true },
    });
    expect(missions.at(-1)?.reward).toEqual(["150–240 gold"]);
  });

  it("pays for a relic with that alone, and lets nobody go for it before there is a place to keep it, which its sheet says", () => {
    const [toe] = offered(camp);
    const [Reliquary] = [LOOTING_HELL.home.improvements.find(({ keepsRelics }) => keepsRelics)!.name];
    expect(toe).toMatchObject({ missionId: "relic-procession", reward: ["Toe of St. Servatius"], action: { enabled: false, reason: expect.stringContaining(Reliquary) as string } });
    expect(offered(withLevels(camp, { reliquary: 1 }))[0]?.action.enabled).toBe(true);
  });

  it("has something to say in their place once the band has done them all", () => {
    const missionsDone = offered(camp).map(({ missionId }) => missionId);
    const model = boardModel({ ...camp, warband: { ...camp.warband, missionsDone } }, ctx);
    expect(model.missions).toEqual([]);
    expect(model.none).not.toBe("");
  });

  it("counts the guards once a watchtower scouts them", () => {
    const [procession] = offered(withLevels(camp, { "bell-of-alarms": 1 }));
    expect(procession).toMatchObject({
      guards: "the Malebranche: 5",
      guardGroups: [{ name: "Malebranche", count: 5 }],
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
        lastingInjuries: ["mangled-hand"],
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
  const home = inPhase(withLevels(camp, { "gaping-jaw": 1 }), "aftermath");
  /** Those who came back, as they are now. */
  const survivors = record.fighters.filter(({ died }) => !died).map(({ fighterId, name, experienceGained, advances }) => ({ ...home.warband.fighters[0]!, id: fighterId, name, experience: experienceGained, advances: advances.length }));
  const state = {
    ...home,
    warband: { ...home.warband, fighters: [...home.warband.fighters, ...survivors] },
    lastAftermath: record,
    battlesSinceUpkeep: 1,
  };

  it("says which battle it is of, so that a view can tell a new one from the one it shows", () => {
    const again = { ...state, lastAftermath: { ...record, reportId: "another" } };
    expect(aftermathModel(again, ctx).battleId).not.toBe(aftermathModel(state, ctx).battleId);
    expect(aftermathModel({ ...state }, ctx).battleId).toBe(aftermathModel(state, ctx).battleId);
  });

  it("has the camp's card of everybody who fought, alive or dead, with nothing to be done about it, and of nobody else", () => {
    const [fallen] = record.fighters;
    const hurt = { ...state.warband.fighters.find(({ id }) => id === "b")!, condition: { kind: "recovering" as const, injuryId: "cracked-skull", battlesToMiss: 1 } };
    const buried = { ...hurt, id: fallen!.fighterId, name: fallen!.name };
    const after = { ...state, warband: { ...state.warband, fighters: state.warband.fighters.map((fighter) => (fighter.id === "b" ? hurt : fighter)), dead: [buried] } };
    const { roster, dead } = campModel(after, ctx);
    const inCamp = [...roster, ...dead].filter(({ fighterId }) => record.fighters.some((fighter) => fighter.fighterId === fighterId));
    expect(inCamp.find(({ fighterId }) => fighterId === "b")?.action).not.toBeNull();
    const { cards } = aftermathModel(after, ctx);
    expect(cards.map(({ fighterId }) => fighterId).toSorted()).toEqual(record.fighters.map(({ fighterId }) => fighterId).toSorted());
    expect(cards).toEqual(inCamp.map((row) => ({ ...row, action: null })));
  });

  it("tells of a way further down if the band found one, but not where it leads", () => {
    const told = (foundWay?: true) => aftermathModel({ ...state, lastAftermath: { ...record, ...(foundWay && { foundWay }) } }, ctx).discovery;
    expect(told()).toBeNull();
    expect(told(true)).not.toBeNull();
    expect(told(true)).not.toContain("Dis");
  });

  it("tells what happened to every fighter", () => {
    const model = aftermathModel(state, ctx);
    expect(model).toMatchObject({
      title: "Victory",
      summary: "Beat the Malebranche after 5 rounds.",
    });
    expect(model.brought).toContain("39 gold");
    expect(model.battlefield).toBe("bridge");
    expect(model.fellLabel).toBe("3 of 5 fell");
    expect(model.abilities).toEqual([{ name: "Riot", when: "round 2" }]);
    expect(model.fallen.map((f) => [f.name, f.fate, f.consequence])).toEqual([
      ["A", "dead", "Gone for good"],
      ["C", "scarred", "−1 Shoot, for good"],
      ["B", "wounded", "Misses 3 missions"],
    ]);
    expect(model.fallen.map((f) => [f.lastingInjuries, f.scar])).toEqual([[["mangled-hand"], null], [[], "lost-eye"], [[], null]]);
    // The dead learn nothing any more.
    expect(model.fallen.map((f) => f.growth?.learnt)).toEqual([undefined, "+1", "+1"]);
    expect(model.standing.map((f) => [f.name, f.growth?.learnt, f.growth?.levels.map(({ gain }) => gain)])).toEqual([["D", "+3", ["+1 Move"]], ["E", "+2", []]]);
    expect(model.succession).toBeNull();
    expect(model.loot).toEqual([
      { lootId: "mammons-gold", isCoin: true, pieces: 20, by: null, inBothArms: false, isPay: false, isTakenHome: false, takenTo: null, name: "Mammon's gold", detail: "Into the coffer", funds: 24, amount: "+24 gold" },
      { lootId: "gilded-lead-cloak", isCoin: false, pieces: 1, by: null, inBothArms: false, isPay: false, isTakenHome: false, takenTo: null, name: "Gilded lead cloak", detail: "Kept", funds: 0, amount: "—" },
    ]);
    const sold = { ...record, loot: [{ lootId: "gilded-lead-cloak", amount: 2, funds: 240 }] };
    expect(aftermathModel({ ...state, lastAftermath: sold }, ctx).loot).toMatchObject([{ detail: "Sold, ×2", pieces: 2, funds: 240, amount: "+240 gold" }]);
    expect(model.underdog).toContain("15 gold");
    expect(aftermathModel({ ...state, lastAftermath: { ...record, missionId: "sunken-farm", loot: [{ ...record.loot[0]!, reward: true }] } }, ctx)).toMatchObject({
      mission: { missionId: "sunken-farm", name: "Plunder the sunken farm" },
      loot: [{ detail: "Mission prize · Into the coffer", isPay: true }],
    });
    expect(model.upkeepNote).toMatch(/^Upkeep for this mission, \d+ gold \(wages \d+ gold, buildings 8 gold\), is paid at camp\.$/);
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
    expect(succession).toContain("Old Trui");
    expect(succession).toContain("Matriarch");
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
    const debug = strategicViewModel(camp, ctx, { notice: null, busy: false }, { debugTools: STANDARD_DEBUG_TOOLS }).debug;
    expect(debug?.actions.map((action) => action.intent)).toEqual([
      { type: "grantFunds", amount: 100 },
      { type: "grantFunds", amount: 1000 },
    ]);
    expect(debug?.actions.every((action) => action.enabled)).toBe(true);
  });

  it("names a debug grant in the theme's currency", () => {
    const divine = context(DIVINE);
    expect(debugModel([addFunds(7)], [], newCampaign(divine), divine)?.actions[0]?.label).toBe("+7 favour");
  });

  it("uses the theme's own words", () => {
    const divine = context(DIVINE);
    const model = strategicViewModel(newCampaign(divine), divine, { notice: null, busy: false });
    expect(model.funds).toMatchObject({ amount: "30", currency: "favour" });
    expect(boardModel(newCampaign(divine), divine)).toMatchObject({ heading: "Callings", back: { label: "Back to devotion" } });
  });
});
