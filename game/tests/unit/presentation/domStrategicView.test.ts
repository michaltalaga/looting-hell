// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STANDARD_DEBUG_TOOLS } from "../../../src/application/debug/debugTools";
import { MILESTONES } from "../../../src/application/debug/milestones";
import { strategicViewModel } from "../../../src/application/presenters/strategicViewModel";
import { missionsOffered } from "../../../src/application/queries";
import { statisticsModel } from "../../../src/application/statistics/statisticsModel";
import type { Intent } from "../../../src/application/view/intent";
import type { StatisticsModel, StatisticsSheetModel } from "../../../src/application/view/statisticsViewModel";
import type { HistoryModel, StrategicViewModel } from "../../../src/application/view/viewModel";
import { PLAIN_VIEWS } from "../../../src/composition/plainViews";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { movesHome } from "../../../src/presentation/camp/onFoot/home/movesHome";
import { movesOnceOver } from "../../../src/presentation/afterBattle/movesOnceOver";
import type { CampSceneMaker } from "../../../src/presentation/camp/campScene";
import type { CampScreenParts } from "../../../src/presentation/camp/campScreen";
import { CampStyles } from "../../../src/presentation/camp/campStyles";
import { plainCampScene } from "../../../src/presentation/dom/camp/plainCampScene";
import { DomStrategicView } from "../../../src/presentation/dom/domStrategicView";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";
import { context, d100, fighterNamed, mustered, needing, newCampaign, NOW, report, run, ScriptedRandom, updateFighter, withFunds, withLevels } from "../support/fixtures";
import { parchments, waysOn } from "./board/sheetFixtures";
import { campStyles, PICTURES, settle, style, twoLooks } from "./camp/campFixtures";
import { sumsInWords } from "./dom/asSeen";

const ctx = context();
const camp = newCampaign(ctx);
const matriarch = fighterNamed(camp, "Mother Geertruy");

function modelOf(state: CampaignState, status: { notice?: string; busy?: boolean; detailsOpen?: boolean } = {}, inGame = ctx): StrategicViewModel {
  return strategicViewModel(state, inGame, { notice: null, busy: false, ...status });
}

/** The camp laid out plainly, which needs no 3D. */
const plainly = () => Promise.resolve(plainCampScene);
const CAMP: CampScreenParts = { styles: campStyles({ camp: plainly }), standIns: PLAIN_VIEWS, dice: { next: () => 0 }, leisure: () => Promise.resolve() };

/** The board of missions, with a picture on the first mission's parchment alone. */
const QUESTS = waysOn(parchments(new Map([["relic-procession", "relic-procession.webp"]])));

/** Longer than the title after a battle stands, and than all of what follows takes where nothing is acted out, in milliseconds. */
const A_WHILE = 2500;
const TO_ITS_END = 15_000;

let root: HTMLElement;
let view: DomStrategicView;
let intents: Intent[];

/** Draws the model and lets the camp's scene load. */
async function show(model: StrategicViewModel): Promise<void> {
  view.render(model);
  await settle();
}

beforeEach(() => {
  root = document.createElement("div");
  document.body.append(root);
  view = new DomStrategicView(root, CAMP, QUESTS);
  intents = [];
  view.onIntent((intent) => intents.push(intent));
});

afterEach(() => {
  root.remove();
  // Whatever screen a test ends on, a sum of gold in it is the icon and the number.
  expect(sumsInWords(root)).toEqual([]);
});

const testId = (id: string) => {
  const found = root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`No ${id}`);
  return found;
};
const button = (text: string) => {
  const found = [...root.querySelectorAll("button")].find((b) => b.textContent?.includes(text));
  if (!found) throw new Error(`No button "${text}"`);
  return found;
};

/** A fighter's card where a team is picked. */
const lineUpCard = (fighterId: string) => {
  const found = root.querySelector<HTMLButtonElement>(`.line-up [data-fighter="${fighterId}"]`);
  if (!found) throw new Error(`No card of ${fighterId}`);
  return found;
};

/** Clicks a thing in the camp's view, to open its card, or the gold, to open the ledger. */
const open = (selector: string) => {
  const found = root.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`No ${selector}`);
  found.click();
};
/** Somebody lined up on the card of hires. */
const recruit = (id: string) => {
  const found = root.querySelector<HTMLButtonElement>(`[data-recruit="${id}"]`);
  if (!found) throw new Error(`No ${id} to hire`);
  return found;
};
/** Goes to hire, and opens the card of somebody there. */
const lookAt = (id: string) => {
  open(".camp-hire");
  recruit(id).click();
};
/** What hires whoever the player looks at. */
const hireButton = () => {
  const found = root.querySelector<HTMLButtonElement>(".fighter-card .button-make");
  if (!found) throw new Error("Nobody to hire is looked at");
  return found;
};
describe("DOM strategic view: camp", () => {
  it("draws the camp's buildings and band, and the gold over them", async () => {
    await show(modelOf(withLevels(camp, { "gaping-jaw": 1, "cauldron-forge": 1, reliquary: 1 })));
    expect(testId("funds").textContent).toBe("500");
    expect(testId("camp-scene").querySelectorAll("[data-plot]")).toHaveLength(6);
    expect(testId("camp-scene").querySelectorAll(".status-built")).toHaveLength(3);
    expect(root.querySelector(".app")?.getAttribute("aria-busy")).toBe("false");
    expect(root.querySelector(".camp-card")).toBeNull();
    expect(testId("camp-scene").querySelectorAll("[data-fighter]")).toHaveLength(6);
  });

  it("shows the card of what is clicked, and closes it", async () => {
    const strict = context(needing("reliquary", { improvementId: "cauldron-forge", level: 2 }));
    await show(modelOf(withLevels(camp, { "gaping-jaw": 1, "cauldron-forge": 1, reliquary: 1 }), {}, strict));
    open('[data-plot="gaping-jaw"]');
    expect(root.querySelector('[data-improvement="gaping-jaw"] .pip-on')).not.toBeNull();
    open('[data-plot="reliquary"]');
    expect(root.querySelector('[data-improvement="gaping-jaw"]')).toBeNull();
    expect(root.querySelector('[data-improvement="reliquary"] .next.warn')?.textContent).toBe("Needs Cauldron Forge, level 2.");
    button("×").click();
    expect(root.querySelector(".camp-card")).toBeNull();
  });

  it("sends an intent for each click", async () => {
    await show(modelOf(camp));
    lookAt("rioter");
    hireButton().click();
    open('[data-plot="gaping-jaw"]');
    root.querySelector<HTMLButtonElement>('[data-improvement="gaping-jaw"] button')?.click();
    expect(intents).toEqual([
      { type: "hire", recruitId: "rioter" },
      { type: "raise", improvementId: "gaping-jaw" },
    ]);
  });

  it("disables what cannot be done and says why", async () => {
    await show(modelOf(withLevels(withFunds(camp, 20), { "bell-of-alarms": 2 })));
    const tooDear = `Too dear: it costs ${MAD_MEGS_MOB.recruits.find((recruit) => recruit.id === "brute")!.cost} gold and you have 20 gold.`;
    open(".camp-hire");
    expect(recruit("brute").dataset["tip"]).toBe(tooDear);
    recruit("brute").click();
    expect(hireButton().disabled, "looked at, but not hired").toBe(true);
    expect(hireButton().dataset["tip"]).toBe(tooDear);
    open('[data-plot="bell-of-alarms"]');
    expect(root.querySelectorAll('[data-improvement="bell-of-alarms"] .button-make'), "it can't be raised any higher").toHaveLength(0);
  });

  it("shows healing and badges", async () => {
    const hurt = updateFighter(camp, matriarch.id, {
      condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 },
    });
    await show(modelOf(hurt));
    expect(root.querySelector(`[data-fighter="${matriarch.id}"]`)?.classList.contains("recovering")).toBe(true);
    expect(root.querySelector(`[data-fighter="${matriarch.id}"]`)?.textContent).toContain("deep wounds");
    open(`[data-fighter="${matriarch.id}"]`);
    expect(root.querySelector(`[data-fighter-card="${matriarch.id}"] .badge`)?.textContent).toBe("Misses 1 mission");
    button("Heal").click();
    expect(intents).toEqual([{ type: "heal", fighterId: matriarch.id }]);
  });

  it("keeps the scene between redraws, and drops a card whose fighter is gone", async () => {
    await show(modelOf(camp));
    const scene = testId("camp-scene");
    open(`[data-fighter="${matriarch.id}"]`);
    await show(modelOf(updateFighter(camp, matriarch.id, { experience: 3 })));
    expect(testId("camp-scene")).toBe(scene);
    expect(root.querySelector(`[data-fighter-card="${matriarch.id}"]`)?.textContent).toContain("3XP");
    const without = { ...camp, warband: { ...camp.warband, fighters: camp.warband.fighters.filter((fighter) => fighter.id !== matriarch.id) } };
    await show(modelOf(without));
    expect(root.querySelector(".camp-card")).toBeNull();
  });
});

describe("DOM strategic view: board of missions", () => {
  const board = (state: CampaignState) => run(state, { type: "goTo", phase: "board" }, ctx);
  /** How many missions this band is offered. */
  const offered = missionsOffered(ctx, camp).length;

  it("nails up a parchment for each mission with its prize alone, and under it what is known of it, from where it is taken", () => {
    view.render(modelOf(board(withLevels(camp, { "bell-of-alarms": 1 }))));
    const sheets = testId("board-screen").querySelectorAll<HTMLElement>("[data-mission]");
    expect(sheets).toHaveLength(offered);
    // A sum is told by the sign of gold, a thing by its name alone.
    const prizes = [...(sheets[1]?.querySelectorAll(".quest-prize > span") ?? [])];
    expect(prizes.map((prize) => [prize.querySelector(".gold-icon") !== null, prize.textContent])).toEqual([[true, "150–240 gold"], [false, "Gilded lead cloak"]]);
    expect(sheets[0]?.textContent).not.toContain("Malebranche");
    const [known, other] = testId("board-screen").querySelectorAll<HTMLElement>(".quest-details");
    expect(known?.textContent).toContain("Devils parade the toe of St. Servatius");
    expect(known?.querySelector(".quest-client")?.textContent).toContain("Sister Odilia");
    expect(known?.textContent).toContain("the Malebranche: 5");
    expect(known?.textContent).toContain("5 × Malebranche");
    expect(sheets[0]?.querySelector(".quest-picture")?.getAttribute("src")).toBe("relic-procession.webp");
    expect(sheets[1]?.querySelector(".quest-picture")).toBeNull();
    // Nothing on the sheet says to click it, but its button is named for whoever has the page read to them.
    expect(sheets[1]?.querySelector("button")?.textContent).toBe("");
    expect(sheets[1]?.querySelector("button")?.getAttribute("aria-label")).toBe(ctx.missions.mission("burning-chapel")!.name);
    sheets[1]?.querySelector("button")?.click();
    expect(intents).toEqual([]);
    other?.querySelector("button")?.click();
    button("Back to camp").click();
    expect(intents).toEqual([{ type: "chooseMission", missionId: "burning-chapel" }, { type: "goTo", phase: "camp" }]);
  });

  it("keeps the camp it is read in while a team is picked, and gives its room to a battle", async () => {
    const scene = () => root.querySelector('[data-testid="camp-scene"]');
    await show(modelOf(camp));
    const first = scene();
    expect(first).not.toBeNull();
    await show(modelOf(board(camp)));
    expect(scene()).toBe(first);
    await show(modelOf(mustered(ctx, camp)));
    expect(scene()).toBeNull();
    await show(modelOf(board(camp)));
    expect(scene()).toBe(first);
    await show(modelOf(mustered(ctx, camp), { busy: true }));
    await show(modelOf(camp));
    expect(scene()).not.toBeNull();
    expect(scene()).not.toBe(first);
    // Nobody reads the missions any more, so the camp's own buttons show again.
    expect(testId("camp-screen").classList.contains("reading")).toBe(false);
  });

  it("lets nobody go when all are wounded", () => {
    const wounded = camp.warband.fighters.reduce((state, fighter) => updateFighter(state, fighter.id, { condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 } }), board(withLevels(camp, { reliquary: 1 })));
    view.render(modelOf(wounded));
    const takes = [...testId("board-screen").querySelectorAll<HTMLButtonElement>(".quest-details button")];
    expect(takes).toHaveLength(offered);
    for (const take of takes) expect([take.disabled, take.dataset["tip"]]).toEqual([true, "Nobody is fit to fight."]);
    // Why is written there too, for whoever points at nothing.
    expect(testId("board-screen").querySelectorAll(".quest-refusal")).toHaveLength(offered);
  });
});

describe("DOM strategic view: muster", () => {
  /** The style draws no 3D here, so the band is shown as cards, and the page says so. */
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lists choices and the sealed roster, and sends toggles and the fight", async () => {
    const state = mustered(ctx, withLevels(camp, { "cauldron-forge": 3, "bell-of-alarms": 1 }));
    await show(modelOf(state));
    const roster = testId("battle-roster");
    expect(roster.querySelectorAll("tbody [data-fighter]")).toHaveLength(6);
    const brute = camp.warband.fighters.find(({ recruitId }) => recruitId === "brute")!;
    expect(Number(roster.querySelector(".green")?.textContent)).toBeGreaterThan(brute.stats["wounds"]!);
    expect(roster.textContent).toContain("Cleaver · Cauldron Forge");
    expect(root.textContent).toContain("Applied from home");
    expect(lineUpCard(matriarch.id).getAttribute("aria-pressed")).toBe("true");
    lineUpCard(matriarch.id).click();
    button("Through the gate").click();
    button("Quick battle").click();
    button("Back to camp").click();
    expect(intents).toEqual([
      { type: "toggleMuster", fighterId: matriarch.id },
      { type: "fightOnBoard" },
      { type: "fight" },
      { type: "goTo", phase: "camp" },
    ]);
  });

  it("keeps the mission's parchment beside the band with the bill, but without the tale the player has just read", async () => {
    await show(modelOf(mustered(ctx, camp)));
    expect(testId("muster-mission").textContent).not.toContain("Hypocrites walk in procession");
    expect(testId("mission-cost").textContent).toBe("81 gold");
    expect(testId("mission-kept").textContent).toBe("189 to 279 gold");
  });

  it("opens the numbers from a button, keeps them open between redraws, and closes them at a click elsewhere", async () => {
    const state = mustered(ctx, camp);
    await show(modelOf(state));
    const isHidden = () => root.querySelector<HTMLElement>(".muster-numbers-tray")?.hidden;
    expect(isHidden()).toBe(true);
    button("Stats and abilities").click();
    await show(modelOf(run(state, { type: "toggleMuster", fighterId: matriarch.id }, ctx)));
    expect(isHidden()).toBe(false);
    lineUpCard(matriarch.id).dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(isHidden()).toBe(true);
  });

  it("keeps the cards in place as fighters are picked, so their pictures don't flicker", async () => {
    const state = mustered(ctx, camp);
    await show(modelOf(state));
    const card = lineUpCard(matriarch.id);
    await show(modelOf(run(state, { type: "toggleMuster", fighterId: matriarch.id }, ctx)));
    expect(lineUpCard(matriarch.id)).toBe(card);
    expect(card.getAttribute("aria-pressed")).toBe("false");
  });

  it("asks for the pictures again when the player comes back, as those nobody waited for were never taken", async () => {
    const state = mustered(ctx, camp);
    await show(modelOf(state));
    const card = lineUpCard(matriarch.id);
    await show(modelOf(run(state, { type: "goTo", phase: "board" }, ctx)));
    await show(modelOf(state));
    expect(lineUpCard(matriarch.id)).not.toBe(card);
  });

  it("marks unfit fighters and shows a busy screen", async () => {
    const state = mustered(ctx, updateFighter(camp, matriarch.id, { condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 } }));
    await show(modelOf(state));
    await show(modelOf(state, { busy: true }));
    expect(lineUpCard(matriarch.id).disabled).toBe(true);
    expect(lineUpCard(matriarch.id).textContent).toContain("Misses 1 mission");
    expect(root.querySelector(".app")?.classList.contains("busy")).toBe(true);
    expect(button("Through the gate").disabled).toBe(true);
    expect(button("Quick battle").disabled).toBe(true);
    expect(root.textContent).not.toContain("Applied from home");
  });
});

describe("DOM strategic view: aftermath", () => {
  /** The style draws no 3D here, so everybody is shown as pictures, and the page says so. */
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /** Shows what a battle led to, and lets the title over it pass. */
  const showAfterBattle = async (state: CampaignState) => {
    view.render(modelOf(state));
    await vi.advanceTimersByTimeAsync(A_WHILE);
  };
  const isKnown = () => testId("after-battle").dataset["phase"] === "known";

  it("tells everything on one screen, which goes on as it was when it is drawn again, and starts anew after the next battle", async () => {
    const state = mustered(ctx, camp);
    const fought = run(state, { type: "recordBattle", report: report(state, { takenOut: [matriarch.id] }) }, { ...ctx, random: new ScriptedRandom([d100(1)]) });
    await showAfterBattle(fought);
    expect(testId("after-battle").querySelectorAll("[data-fighter]")).toHaveLength(6);
    expect(isKnown()).toBe(false);
    expect(root.textContent).not.toContain("Dead");
    // Drawn again, such as for the gold a tester adds, it goes on as it was.
    const screen = testId("after-battle");
    view.render(modelOf(withFunds(fought, 1000)));
    expect(testId("after-battle")).toBe(screen);

    testId("after-battle").querySelector<HTMLElement>(`button[data-fighter="${matriarch.id}"]`)?.click();
    await vi.advanceTimersByTimeAsync(TO_ITS_END);
    expect(testId("after-battle").querySelector("[data-fate]")?.getAttribute("data-fate")).toBe("dead");
    expect(testId("succession").textContent).toContain(fought.warband.fighters.find((f) => f.id === fought.lastAftermath?.newLeaderId)?.name);
    expect(isKnown()).toBe(true);
    // Told once, it isn't told again.
    view.render(modelOf(fought));
    expect(isKnown()).toBe(true);
    // The next battle is.
    const again = mustered(ctx, run(fought, { type: "enterCamp" }, ctx));
    const fell = again.musterSelection[0] ?? "";
    const next = run(again, { type: "recordBattle", report: { ...report(again, { takenOut: [fell] }), id: "next" } }, ctx);
    await showAfterBattle(next);
    expect(isKnown()).toBe(false);
  });

  it("has the moves of the way home worked out meanwhile, once", async () => {
    const ahead = vi.fn();
    const styles = new CampStyles(["3d", "pixel"].map((id) => ({ ...style(id, PICTURES, plainly), ahead })), twoLooks());
    view = new DomStrategicView(root, { ...CAMP, styles }, QUESTS);
    const state = mustered(ctx, camp);
    const fought = run(state, { type: "recordBattle", report: report(state, { takenOut: [matriarch.id] }) }, ctx);
    await showAfterBattle(fought);
    view.render(modelOf(withFunds(fought, 1000)));
    const { screen } = modelOf(fought);
    if (screen.kind !== "aftermath") throw new Error("No battle to come home from");
    expect(ahead).toHaveBeenCalledTimes(1);
    expect(ahead.mock.calls[0]?.[0]).toEqual(movesHome(styles.settingFor(state.warband.typeId).look, screen));
  });

  it("says what happens there to whoever listens, and that it is over once another screen opens", async () => {
    const heard: string[] = [];
    view = new DomStrategicView(root, CAMP, QUESTS, undefined, { announce: ({ type }) => heard.push(type) });
    const state = mustered(ctx, camp);
    await showAfterBattle(run(state, { type: "recordBattle", report: report(state, { takenOut: [matriarch.id] }) }, ctx));
    expect(heard).toEqual(["opened"]);
    view.render(modelOf(camp));
    expect(heard).toEqual(["opened", "closed"]);
  });

  it("tells what the battle brought, and goes back to camp", async () => {
    const state = mustered(ctx, camp);
    const battle = report(state, {
      loot: [{ lootId: "mammons-gold", amount: 15 }],
      ownRating: 10,
      rivalRating: 80,
      abilitiesUsed: [{ abilityId: "riot", round: 1 }],
    });
    const fought = run(state, { type: "recordBattle", report: battle }, ctx);
    await showAfterBattle(fought);
    await vi.advanceTimersByTimeAsync(TO_ITS_END);
    expect(testId("after-battle").textContent).toContain("Victory");
    expect(testId("after-battle").textContent).toContain("Silence the cantor");
    // One sum, the bonus in it; what it is made of is in the details.
    expect(testId("brought").textContent).toContain(String(fought.lastAftermath?.fundsGained ?? 0));
    expect(fought.lastAftermath?.fundsGained).toBeGreaterThan(50);
    button("Back to camp").click();
    expect(intents).toEqual([{ type: "enterCamp" }]);
    view.render(modelOf(fought, { detailsOpen: true }));
    for (const told of ["Silence the cantor", matriarch.name, "Underdog bonus", "Mission prize", "Riot"]) expect(testId("battle-details").textContent).toContain(told);
  });

  it("lays the details over the screen, and the battle's statistics over them, each out of reach under the next and giving the focus back as it closes", async () => {
    const state = mustered(ctx, camp);
    const fought = run(state, { type: "recordBattle", report: report(state) }, ctx);
    const over = (detailsOpen: boolean, statistics = false) => view.render(strategicViewModel(fought, ctx, { notice: null, busy: false, detailsOpen }, {}, statistics ? statisticsModel(null, "last", camp.warband.typeId, ctx) : null));
    await showAfterBattle(fought);
    button("Skip").click();
    button("Details").focus();
    button("Details").click();
    over(true);
    const inReach = (id: string) => !testId(id).hasAttribute("inert");
    expect([inReach("after-battle"), inReach("battle-details")]).toEqual([false, true]);
    expect(testId("battle-details").contains(document.activeElement)).toBe(true);

    button("Statistics of this battle").focus();
    button("Statistics of this battle").click();
    over(true, true);
    expect([inReach("after-battle"), inReach("battle-details"), inReach("statistics")]).toEqual([false, false, true]);
    expect(testId("statistics").contains(document.activeElement)).toBe(true);

    over(true);
    expect(inReach("battle-details")).toBe(true);
    expect(document.activeElement).toBe(button("Statistics of this battle"));
    testId("battle-details").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    over(false);
    expect(inReach("after-battle")).toBe(true);
    expect(document.activeElement).toBe(button("Details"));
    expect(intents).toEqual([{ type: "showDetails" }, { type: "showStatistics", of: "last" }, { type: "closeDetails" }]);
  });

  it("says nothing of what was brought where nothing was", async () => {
    const state = mustered(ctx, camp);
    await showAfterBattle(run(state, { type: "recordBattle", report: report(state, { winner: "them" }) }, ctx));
    button("Skip").click();
    expect(root.querySelector('[data-testid="brought"]')).toBeNull();
  });
});

describe("DOM strategic view: behaviour", () => {
  it("never takes off the page what stays on it, however often it is drawn, as that blinks", async () => {
    await show(modelOf(camp));
    view.render(modelOf({ ...camp, phase: "map" }));
    const stay = [testId("camp-screen"), testId("map-screen")];
    const watched = new MutationObserver(() => undefined);
    watched.observe(root, { childList: true, subtree: true });
    view.render(modelOf({ ...camp, phase: "map" }, { notice: "No." }));
    view.render(modelOf({ ...camp, phase: "map" }));
    const removed = watched.takeRecords().flatMap(({ removedNodes }) => [...removedNodes]);
    watched.disconnect();
    expect(removed, "the gold over it is drawn anew").not.toHaveLength(0);
    expect(stay.filter((part) => removed.some((each) => each.contains(part)))).toEqual([]);
  });

  it("shows a notice that can be dismissed", () => {
    view.render(modelOf(camp, { notice: "Your fighters are owed 9 gold in wages: pay them first." }));
    expect(root.querySelector('[role="alert"]')?.textContent).toContain("owed 9 gold");
    button("Dismiss").click();
    expect(intents).toEqual([{ type: "dismissNotice" }]);
  });

  it("puts keyboard focus back on the same action after a redraw", async () => {
    const rich = withFunds(camp, 500);
    await show(modelOf(rich));
    lookAt("looter");
    hireButton().focus();
    view.render(modelOf(run(rich, { type: "hire", recruitId: "rioter" }, ctx)));
    expect(document.activeElement).toBe(hireButton());
    expect(root.querySelector(".fighter-card")?.getAttribute("aria-label")).toBe("Looter");
  });

  it("leaves focus alone when it was elsewhere or its action is gone", async () => {
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    await show(modelOf(camp));
    expect(document.activeElement).toBe(outside);
    outside.remove();
    lookAt("looter");
    hireButton().focus();
    view.render(modelOf(mustered(ctx, camp)));
    expect(root.contains(document.activeElement)).toBe(false);
  });

  it("stops sending intents to a listener that left", async () => {
    const heard: Intent[] = [];
    const stop = view.onIntent((intent) => heard.push(intent));
    stop();
    await show(modelOf(camp));
    lookAt("rioter");
    hireButton().click();
    expect(heard).toEqual([]);
    expect(intents).toHaveLength(1);
  });
});

describe("DOM strategic view: the game's look", () => {
  let look: ReturnType<typeof twoLooks>;
  /** The pictures of fighters on the screen, once taken. */
  const pictures = async () => {
    await settle();
    return [...root.querySelectorAll<HTMLImageElement>("[data-fighter] img")].map((picture) => picture.getAttribute("src") ?? "");
  };
  const allInPixels = (shown: readonly string[]) => shown.length > 0 && shown.every((picture) => picture.startsWith("pixels/"));

  beforeEach(() => {
    look = twoLooks();
    view = new DomStrategicView(root, { ...CAMP, styles: campStyles({ look, camp: plainly }) }, QUESTS);
  });

  it("changes on the screen the player is on, whichever that is", async () => {
    await show(modelOf(camp));
    const scene = testId("camp-scene");
    look.choose("pixel");
    await settle();
    expect(testId("camp-scene")).not.toBe(scene);
    look.choose("3d");
    await show(modelOf(mustered(ctx, camp)));
    expect((await pictures()).some((picture) => picture.startsWith("pixels/"))).toBe(false);
    look.choose("pixel");
    expect(allInPixels(await pictures())).toBe(true);
  });

  it("changes nothing under a battle, and is that of the screens after it", async () => {
    await show(modelOf(mustered(ctx, camp), { busy: true }));
    const covered = root.firstElementChild;
    look.choose("pixel");
    expect(root.firstElementChild).toBe(covered);
    await show(modelOf(mustered(ctx, camp)));
    expect(allInPixels(await pictures())).toBe(true);
  });
});

describe("DOM strategic view: the gold", () => {
  const tray = () => root.querySelector<HTMLElement>(".coffer-tray");

  it("is a sign, the sum and what a turn costs, on any screen", () => {
    for (const state of [camp, mustered(ctx, camp)]) {
      const model = modelOf(state);
      view.render(model);
      const gold = root.querySelector(".coffer-toggle");
      expect(gold?.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("gold");
      expect(gold?.textContent).toBe(`500(${model.funds.perTurn.amount})`);
      expect(testId("per-turn").classList).toContain("tone-ember");
    }
  });

  it("shows a gain in green", () => {
    const model = modelOf(camp);
    view.render({ ...model, funds: { ...model.funds, perTurn: { label: "Each turn", amount: "+12", tone: "green" } } });
    expect(testId("per-turn").textContent).toBe("(+12)");
    expect(testId("per-turn").classList).toContain("tone-green");
  });

  it("opens the ledger and the stash over any screen", () => {
    const stashed = { ...camp, warband: { ...camp.warband, stash: [{ lootId: "gilded-lead-cloak", amount: 1 }] } };
    for (const state of [stashed, mustered(ctx, stashed)]) {
      view.render(modelOf(state));
      expect(tray()?.hidden).toBe(true);
      open(".coffer-toggle");
      expect(tray()?.hidden).toBe(false);
      expect(testId("ledger-total").textContent).toBe("500 gold");
      expect(tray()?.textContent).toContain("Gilded lead cloak");
      open(".coffer-toggle");
    }
  });

  it("closes the ledger, with nothing to open, in the aftermath", () => {
    const state = mustered(ctx, camp);
    view.render(modelOf(state));
    open(".coffer-toggle");
    view.render(modelOf(run(state, { type: "recordBattle", report: report(state) }, ctx)));
    expect(tray()?.hidden).toBe(true);
    expect(root.querySelector<HTMLButtonElement>(".coffer-toggle")?.disabled).toBe(true);
  });
});

describe("DOM strategic view: debug mode", () => {
  const withDebug = (state: CampaignState) => strategicViewModel(state, ctx, { notice: null, busy: false }, { debugTools: STANDARD_DEBUG_TOOLS, milestones: MILESTONES });
  const debugMenu = () => root.querySelector<HTMLElement>("[data-testid=debug]");
  const tools = () => root.querySelector(".hud-tools");
  const tray = () => root.querySelector<HTMLElement>(".debug-tray");
  const toggle = () => {
    const found = root.querySelector<HTMLButtonElement>("[data-testid=debug] .admin-tool");
    if (!found) throw new Error("No debug toggle");
    return found;
  };

  it("shows no debug tools to a player not allowed them", async () => {
    await show(modelOf(camp));
    expect(debugMenu()).toBeNull();
    expect(tools()).toBeNull();
  });

  it("puts the tools in a corner of their own, folded away until the wrench is clicked, and sends each one's intent", async () => {
    await show(withDebug(camp));
    expect(tools()?.contains(debugMenu())).toBe(true);
    expect(tools()?.contains(testId("funds"))).toBe(false);
    expect(tray()?.hidden).toBe(true);
    toggle().click();
    expect(tray()?.hidden).toBe(false);
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    button("+100 gold").click();
    button("+1000 gold").click();
    expect(intents).toEqual([
      { type: "grantFunds", amount: 100 },
      { type: "grantFunds", amount: 1000 },
    ]);
  });

  it("changes what the band has behind it once that is saved, and keeps what is chosen through a redraw until then", async () => {
    const lit = () => [...(tray()?.querySelectorAll('.debug-choice[aria-pressed="true"]') ?? [])].map(({ textContent }) => textContent);
    await show(withDebug(camp));
    toggle().click();
    const before = lit();
    expect(button("Save").disabled).toBe(true);
    button("Toe of St. Servatius").click();
    button("Silence the cantor").click();
    view.render(withDebug(run(camp, { type: "grantFunds", amount: 100 }, ctx)));
    expect(lit()).toEqual([...before, "Toe of St. Servatius", "Silence the cantor"]);
    expect(intents).toEqual([]);
    button("Save").click();
    const hasAlready = withDebug(camp).debug!.milestones!.groups.flatMap(({ choices }) => choices.filter(({ isOn }) => isOn).map(({ id }) => id));
    const saved = { type: "setMilestones", milestoneIds: [...hasAlready, "relic toe-of-st-servatius", "mission burning-chapel"] } as const;
    expect(intents).toEqual([saved]);

    view.render(withDebug(run(camp, saved, ctx)));
    button("Toe of St. Servatius").click();
    expect(lit()).toEqual([...before, "Silence the cantor"]);
    button("Discard").click();
    expect(lit()).toEqual([...before, "Toe of St. Servatius", "Silence the cantor"]);
    expect(button("Save").disabled).toBe(true);
  });

  it("keeps the tray open across redraws, on every screen, until the wrench or Escape closes it", async () => {
    await show(withDebug(camp));
    toggle().click();
    view.render(withDebug(run(camp, { type: "grantFunds", amount: 100 }, ctx)));
    expect(tray()?.hidden).toBe(false);
    view.render(withDebug(mustered(ctx, camp)));
    expect(tray()?.hidden).toBe(false);
    toggle().click();
    expect(tray()?.hidden).toBe(true);
    toggle().click();
    tray()?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(tray()?.hidden).toBe(true);
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    toggle().click();
    tray()?.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(tray()?.hidden).toBe(false);
    testId("muster-screen").dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(tray()?.hidden).toBe(true);
  });
});

describe("DOM strategic view: setting out", () => {
  it("puts the camp away, and has the moves worked out ahead that those who go need after the battle, once they are out of sight", async () => {
    const ahead = vi.fn();
    const putAway = vi.fn();
    const watched = async (): Promise<CampSceneMaker> => {
      const make = await plainly();
      return (...given) => {
        const scene = make(...given);
        vi.spyOn(scene, "dispose").mockImplementation(putAway);
        return scene;
      };
    };
    const styles = new CampStyles(["3d", "pixel"].map((id) => ({ ...style(id, PICTURES, watched), ahead })), twoLooks());
    root.replaceChildren();
    view = new DomStrategicView(root, { ...CAMP, styles }, QUESTS);
    await show(modelOf(camp));
    const state = mustered(ctx, camp);
    await show(modelOf(state));
    expect(ahead).not.toHaveBeenCalled();
    expect(putAway).not.toHaveBeenCalled();
    await view.setOut();
    expect(putAway).toHaveBeenCalledTimes(1);
    expect(ahead).toHaveBeenCalledTimes(1);
    const look = styles.settingFor(state.warband.typeId).look;
    const going = state.warband.fighters.filter(({ id }) => state.musterSelection.includes(id));
    expect(going.length).toBeGreaterThan(0);
    expect(ahead.mock.calls[0]?.[0]).toEqual(movesOnceOver(look, going.map(({ recruitId, lastingInjuries }) => ({ recruitId, lastingInjuries }))));
  });
});

describe("DOM strategic view: the statistics", () => {
  const show = (of: "campaign" | number): Intent => ({ type: "showStatistics", of });
  const figure = { name: "Grietje", role: "Rioter", leader: false, skin: "#fff", upper: "#fff", lower: "#fff", skirt: true, armour: null, feet: "#000", hat: false };
  const row = (id: string, share: number) => ({ fighterId: id, name: id, dealt: { amount: `${share * 20} damage`, share }, details: [`${id} did this`], fell: null });
  const CAMPAIGN: StatisticsSheetModel = {
    title: "The whole campaign",
    subtitle: "1 battle",
    tallies: [{ label: "Played", value: "2 h 5 min", note: null }, { label: "Attacks", value: "12", note: "50% hit" }],
    champion: { title: "Most damage", name: "Grietje", recruitId: "rioter", lastingInjuries: [], figure, damage: "20 damage", detail: null },
    fightersLabel: "Who did what",
    fighters: [row("Grietje", 1), row("Trijn", 0.25)],
    parts: [{ label: "What was bought", rows: [{ label: "Fighters", detail: "Rioter ×2", amount: "100 gold" }] }, { label: "Gold in and out", rows: [{ label: "Wages", detail: "", amount: "−40 gold" }] }],
    folds: true,
    note: "Not counted: one.",
  };
  const STATISTICS: StatisticsModel = {
    heading: "Statistics",
    warbandType: camp.warband.typeId,
    close: { label: "Close", intent: { type: "closeStatistics" }, enabled: true, reason: null },
    choices: [{ label: "The whole campaign", detail: "1 battle", outcome: null, isShown: true, intent: show("campaign") }, { label: "The toll-gate", detail: "Won", outcome: "won", isShown: false, intent: show(7) }],
    sheet: CAMPAIGN,
  };
  const withStatistics = (statistics: StatisticsModel | null) => strategicViewModel(camp, ctx, { notice: null, busy: false }, {}, statistics);
  const folds = () => [...testId("statistics").querySelectorAll("details")];
  const opened = () => folds().filter(({ open }) => open).map((fold) => fold.querySelector("summary")?.textContent);

  it("lie over the camp, which can't be reached until they are closed, by the cross, Escape or a click beside them", () => {
    view.render(withStatistics(STATISTICS));
    expect(testId("camp-screen").inert || testId("camp-screen").hasAttribute("inert")).toBe(true);
    root.querySelector<HTMLButtonElement>('[aria-label="Close"]')?.click();
    testId("statistics").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    testId("statistics").dispatchEvent(new Event("pointerdown", { bubbles: true }));
    testId("statistics").querySelector(".tally")?.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(intents).toEqual(Array.from({ length: 3 }, () => ({ type: "closeStatistics" })));
    view.render(withStatistics(null));
    expect(root.querySelector("[data-testid=statistics]")).toBeNull();
    expect(testId("camp-screen").hasAttribute("inert")).toBe(false);
  });

  it("take the focus as they open and give it back once closed", () => {
    view.render(withStatistics(null));
    const before = root.querySelector<HTMLElement>(".coffer-toggle")!;
    before.focus();
    view.render(withStatistics(STATISTICS));
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Close");
    view.render(withStatistics(STATISTICS));
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Close");
    view.render(withStatistics(null));
    expect(document.activeElement).toBe(before);
  });

  it("show each fighter's bar by their share, whoever dealt the most on their own, and the rest folded away", async () => {
    view.render(withStatistics(STATISTICS));
    await settle();
    const bars = [...testId("statistics").querySelectorAll<HTMLElement>(".deeds-bar")];
    expect(bars.map((bar) => bar.style.getPropertyValue("--share"))).toEqual(["1", "0.25"]);
    expect(testId("champion").textContent).toContain("Grietje");
    expect(testId("champion").querySelector("img, svg")).not.toBeNull();
    expect(folds()).toHaveLength(3);
    expect(opened()).toEqual(["Who did what"]);
    // Folds of one name: the browser closes the others.
    expect(new Set(folds().map((fold) => fold.getAttribute("name"))).size).toBe(1);
  });

  it("open on what was bought where nobody fought", () => {
    view.render(withStatistics({ ...STATISTICS, sheet: { ...CAMPAIGN, champion: null, fighters: [] } }));
    expect(opened()).toEqual(["What was bought"]);
  });

  it("show all of a battle open, with no bar where nobody noted who dealt what, and no list beside one shown alone", () => {
    const quick = { fighterId: "Grietje", name: "Grietje", dealt: null, details: ["+2 experience"], fell: "Fell: lost an eye" };
    view.render(withStatistics({ ...STATISTICS, choices: [], sheet: { ...CAMPAIGN, champion: null, fighters: [quick], folds: false } }));
    expect(folds()).toEqual([]);
    expect(testId("statistics").querySelectorAll(".sums")).toHaveLength(2);
    expect(testId("statistics").querySelector(".deeds-bar")).toBeNull();
    expect(testId("statistics").textContent).toContain("Fell: lost an eye");
    expect(testId("statistics").querySelector("nav")).toBeNull();
  });

  it("choose a battle, and say they are being counted until they are", () => {
    view.render(withStatistics(STATISTICS));
    button("The toll-gate").click();
    expect(intents).toEqual([show(7)]);
    view.render(withStatistics({ ...STATISTICS, choices: [], sheet: null }));
    expect(testId("statistics").querySelector(".statistics-sheet")).toBeNull();
    expect(testId("statistics").textContent).toContain("Counting");
  });
});

describe("DOM strategic view: the way back", () => {
  const goBack = (to: number) => ({ label: "Go back", intent: { type: "goBack" as const, to }, enabled: true, reason: null });
  const fightAgain = (step: number) => ({ label: "Fight again", intent: { type: "fightAgain" as const, step }, enabled: true, reason: null });
  const HISTORY: HistoryModel = {
    heading: "Go back",
    keep: { label: "Save this moment", name: "After 1 battle" },
    kept: [{ step: 3, label: "Seven of us", at: NOW, actions: [goBack(3)] }],
    battles: [{ step: 5, label: "Before the toll-gate", at: NOW, outcome: "Lost", actions: [goBack(5), fightAgain(5)] }, { step: 1, label: "The beginning", at: NOW, actions: [goBack(1)] }],
    earlierLabel: "Every step so far",
    earlier: [{ step: 2, label: "Added 100 gold", at: NOW, outcome: "Grietje owed 9 gold", actions: [goBack(2)] }],
  };
  const withHistory = (history: HistoryModel) => strategicViewModel(camp, ctx, { notice: null, busy: false }, { history });
  const tray = () => root.querySelector<HTMLElement>(".history-tray");
  const openTray = (history: HistoryModel) => {
    view.render(withHistory(history));
    open("[data-testid=history] .admin-tool");
  };

  it("is shown only where it is offered", () => {
    view.render(modelOf(camp));
    expect(root.querySelector("[data-testid=history]")).toBeNull();
  });

  it("goes to a saved moment, to before a battle, into it again or to any step, each closing the tray", () => {
    for (const label of ["Go back: Seven of us", "Go back: Before the toll-gate", "Fight again: Before the toll-gate", "Go back: Added 100 gold"]) {
      openTray(HISTORY);
      expect(tray()?.hidden).toBe(false);
      root.querySelector<HTMLButtonElement>(`.history-tray button[aria-label="${label}"]`)?.click();
      expect(tray()?.hidden).toBe(true);
    }
    expect(intents).toEqual([{ type: "goBack", to: 3 }, { type: "goBack", to: 5 }, { type: "fightAgain", step: 5 }, { type: "goBack", to: 2 }]);
  });

  it("lists the battles without unfolding anything, with what came of each", () => {
    openTray(HISTORY);
    const battles = [...(tray()?.querySelectorAll(".history-battles li") ?? [])];
    expect(battles.map((battle) => battle.closest("details"))).toEqual([null, null]);
    expect(battles.map((battle) => battle.textContent?.includes("Lost"))).toEqual([true, false]);
  });

  it("saves this moment under the name offered or one typed over it, and stays open to show it", () => {
    openTray(HISTORY);
    const name = root.querySelector<HTMLInputElement>(".history-save-field")!;
    expect(name.value).toBe("After 1 battle");
    button("Save this moment").click();
    name.value = "Before the bridge";
    button("Save this moment").click();
    expect(intents).toEqual([{ type: "keepMoment", name: "After 1 battle" }, { type: "keepMoment", name: "Before the bridge" }]);
    expect(tray()?.hidden).toBe(false);
  });

  it("is closed by Escape right after a moment was saved, as the button keeps the focus", () => {
    openTray(HISTORY);
    button("Save this moment").focus();
    view.render(withHistory({ ...HISTORY, kept: [] }));
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(tray()?.hidden).toBe(true);
  });

  it("offers only what there is to go back to in a new game", () => {
    openTray({ ...HISTORY, kept: [], battles: [], earlier: [] });
    expect(tray()?.querySelectorAll("button")).toHaveLength(1);
    expect(tray()?.querySelector("details")).toBeNull();
  });
});

describe("DOM strategic view: UI kit", () => {
  it("dresses its element in the warband's UI kit", async () => {
    const element = document.createElement("div");
    const asked: string[] = [];
    const kits = { kitFor: (warband: string) => (asked.push(warband), Promise.resolve(new Map([["token", { scaling: "whole" as const, width: 9, height: 9, cornerWidth: 0, cornerHeight: 0, reach: 0, paper: null, ink: null, accent: null, tip: null, looks: new Map([["normal", "t.webp"]]) }]]))) };
    const themed = new DomStrategicView(element, CAMP, QUESTS, kits);
    themed.render({ ...modelOf(camp), uiKit: "mob" });
    await Promise.resolve();
    await Promise.resolve();
    expect(asked).toEqual(["mob"]);
    expect(element.classList.contains("kit-token")).toBe(true);
  });
});
