import { describe, expect, it } from "vitest";
import { campaignStatistics } from "../../../../src/application/statistics/campaignStatistics";
import { statisticsModel } from "../../../../src/application/statistics/statisticsModel";
import type { StatisticsModel, StatisticsSheetModel } from "../../../../src/application/view/statisticsViewModel";
import { composeGame } from "../../../../src/composition/composeGame";
import { playedOutBattles } from "../../../../src/composition/playedOutBattles";
import type { TacticalFact } from "../../../../src/domain/battle/tacticalEvents";
import type { CampaignStep } from "../../../../src/domain/chronicle";
import type { CampaignState } from "../../../../src/domain/model/campaign";
import type { AftermathRecord } from "../../../../src/domain/model/aftermath";
import type { CampaignStore } from "../../../../src/domain/ports/campaignStore";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { MemoryCampaignStore } from "../../../../src/infrastructure/storage/memoryCampaignStore";
import { HeadlessStrategicView } from "../../../../src/presentation/headless/headlessStrategicView";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { context, firstMission, newCampaign, NOW, RecordingNavigator } from "../../support/fixtures";

const MINUTE = 60;
const ctx = context();
const MOB = newCampaign(ctx).warband.typeId;
/** The tests' own band in its camp, with nothing built. */
const AT_HOME: CampaignState = { ...newCampaign(ctx), home: { levels: {} } };

/** A game played on from a camp with missions to choose from, each step taking a minute, its missions fought on the board. */
function game({ store = new MemoryCampaignStore(AT_HOME), timed = true }: { readonly store?: CampaignStore; readonly timed?: boolean } = {}) {
  const view = new HeadlessStrategicView();
  const random = new SeededRandom(3);
  const opened = composeGame({
    view,
    store,
    navigator: new RecordingNavigator(),
    random,
    clock: { now: () => NOW },
    ...(timed ? { timer: { take: () => MINUTE } } : {}),
    boardBattles: () => playedOutBattles({ theme: LOOTING_HELL, random }),
    isAdmin: true,
    steps: [],
  });
  opened.start();
  const { controller, session } = opened;
  const fight = async (how: "fight" | "fightOnBoard") => {
    await controller.handle({ type: "chooseMission", missionId: firstMission(context(), session.state, "sunken-farm").id });
    for (const { id, condition } of session.state.warband.fighters) if (condition.kind === "ready" && !session.state.musterSelection.includes(id)) await controller.handle({ type: "toggleMuster", fighterId: id });
    await controller.handle({ type: how });
  };
  const home = () => controller.handle({ type: "enterCamp" });
  const statistics = (): StatisticsModel => view.last.statistics ?? expect.fail("The statistics aren't open");
  const sheet = (): StatisticsSheetModel => statistics().sheet ?? expect.fail("Nothing is counted yet");
  const steps = () => store.steps();
  return { controller, session, view, fight, home, statistics, sheet, steps };
}

const part = ({ parts }: StatisticsSheetModel, label: string) => parts.find((one) => one.label === label)?.rows ?? [];
const tally = ({ tallies }: StatisticsSheetModel, label: string) => tallies.find((one) => one.label === label)?.value;

/** The id of one of those the battle in these steps was fought against. */
function enemyIdIn(steps: readonly CampaignStep[]): string {
  const { course } = steps.flatMap(({ events }) => events).find((event) => event.type === "battleFought") ?? expect.fail("No battle was noted");
  const opened = course.events.find((event) => event.type === "battleOpened");
  return opened?.battle.battle.fighters.find(({ sideId }) => sideId !== course.sideId)?.id ?? expect.fail("Nobody to fight");
}

describe("a campaign's statistics", () => {
  it("count what was bought and what it cost, and the gold gained and spent by what for", async () => {
    const { controller, session, steps } = game();
    const before = session.state.funds;
    await controller.handle({ type: "raise", improvementId: "bonesetters-tent" });
    await controller.handle({ type: "hire", recruitId: "rioter" });
    await controller.handle({ type: "hire", recruitId: "rioter" });
    const { hired, raised, healed, funds } = campaignStatistics(await steps());
    expect(hired.times).toEqual(new Map([["rioter", 2]]));
    expect(raised.times).toEqual(new Map([["bonesetters-tent", 1]]));
    expect(healed).toEqual({ times: new Map(), cost: 0 });
    expect(hired.cost + raised.cost).toBe(before - session.state.funds);
    expect(funds).toEqual(new Map([["raise", -raised.cost], ["hire", -hired.cost]]));

    const built = session.state.funds;
    await controller.handle({ type: "tearDown", improvementId: "bonesetters-tent" });
    const after = campaignStatistics(await steps());
    expect(after.funds.get("salvage")).toBe(session.state.funds - built);
    expect(after.raised, "it was bought all the same").toEqual(raised);
  });

  it("add up what each fighter did in every battle noted, and how many they fought", async () => {
    const { fight, home, steps } = game();
    await fight("fightOnBoard");
    await home();
    await fight("fightOnBoard");
    const { battles, fighters } = campaignStatistics(await steps());
    expect(battles.map(({ noted }) => noted)).toEqual([true, true]);
    const sum = (id: string) => battles.flatMap((battle) => battle.fighters).filter(({ fighterId }) => fighterId === id).reduce((damage, { deeds }) => damage + (deeds?.damage ?? 0), 0);
    expect(fighters.length).toBeGreaterThan(0);
    for (const { fighterId, deeds, battles: fought } of fighters) {
      expect(deeds?.damage).toBe(sum(fighterId));
      expect(fought).toBe(battles.filter((battle) => battle.fighters.some((one) => one.fighterId === fighterId)).length);
    }
  });

  it("leave out what was gone back from, but not the time it took", async () => {
    const { controller, fight, steps } = game();
    await controller.handle({ type: "hire", recruitId: "rioter" });
    const hired = (await steps()).at(-1);
    await fight("fight");
    const played = campaignStatistics(await steps());
    expect(played.battles).toHaveLength(1);
    await controller.handle({ type: "goBack", to: hired?.number ?? 0 });
    const after = campaignStatistics(await steps());
    expect(after.battles).toHaveLength(0);
    expect(after.hired).toEqual(played.hired);
    expect(after.seconds).toBe(played.seconds + MINUTE);
  });

  it("count among the dead nobody who came back", () => {
    const events = (["fighterDied", "fighterDied", "fighterRaised"] as const).map((type, index) => ({ type, fighterId: `f${index % 2}` }));
    expect(campaignStatistics([{ number: 1, at: NOW, events: [{ type: "campaignOpened", campaign: newCampaign(ctx) }] }, { number: 2, at: NOW, events }]).died).toBe(1);
  });

  it("say since when time is counted in a game begun before it was, and which battles came before anything was kept", () => {
    const campaign = newCampaign(ctx);
    const opening: CampaignStep = { number: 1, at: NOW, events: [{ type: "campaignOpened", campaign: { ...campaign, warband: { ...campaign.warband, battlesPlayed: 4 } } }] };
    const next: CampaignStep = { number: 2, at: NOW + 1, played: 5, events: [{ type: "momentKept", name: "Now" }] };
    expect(campaignStatistics([opening, next])).toMatchObject({ seconds: 5, timedSince: NOW + 1, battlesBefore: 4 });
    expect(campaignStatistics([{ ...opening, played: 0 }, next]).timedSince).toBeNull();
    expect(campaignStatistics([opening]).timedSince).toBeNull();
    const { sheet } = statisticsModel([opening, next], "campaign", MOB, ctx);
    expect(sheet?.note).toContain("4 battles");
    expect(sheet?.tallies[0]?.note).not.toBeNull();
  });
});

describe("the statistics on the screen", () => {
  it("open on the last battle alone, or on the whole campaign with its battles to choose from, latest first, and close", async () => {
    const { controller, fight, home, statistics, sheet, view } = game();
    expect(view.last.statistics).toBeNull();
    await fight("fight");
    await home();
    await fight("fightOnBoard");
    await controller.handle({ type: "showStatistics", of: "last" });
    const battle = sheet();
    expect(statistics().choices, "the battle just fought is shown on its own").toEqual([]);
    expect(battle.champion?.name).toBe(battle.fighters[0]?.name);
    const shares = battle.fighters.map(({ dealt }) => dealt?.share ?? -1);
    expect(shares).toEqual(shares.toSorted((a, b) => b - a));
    expect(shares[0]).toBe(1);
    expect([battle.folds, battle.note]).toEqual([false, null]);

    await controller.handle({ type: "showStatistics", of: "campaign" });
    expect(statistics().choices.map(({ isShown }) => isShown)).toEqual([true, false, false]);
    const [, latest] = statistics().choices;
    expect(sheet().title).not.toBe(battle.title);
    // The quick battle tells nothing, so the campaign's numbers are the noted one's, and it says so.
    expect(tally(sheet(), "Damage dealt")).toBe(tally(battle, "Damage dealt"));
    expect(sheet().note).toContain("1 battle");
    expect(part(sheet(), "Gold in and out")).not.toHaveLength(0);
    expect(sheet().folds).toBe(true);
    expect(sheet().fighters.flatMap(({ details }) => details).join()).toMatch(/walked \d+ m\b/u);

    await controller.handle(latest?.intent ?? expect.fail("Nothing to choose"));
    expect(sheet(), "the same details, whichever way it is opened").toEqual(battle);
    expect(statistics().choices.map(({ isShown }) => isShown)).toEqual([false, true, false]);

    await controller.handle(statistics().close.intent);
    expect(view.last.statistics).toBeNull();
  });

  it("show the champion with the lasting injuries they fought with", async () => {
    const { fight, steps } = game();
    await fight("fightOnBoard");
    const { aftermath } = campaignStatistics(await steps()).battles[0] ?? expect.fail("No battle");
    const maimed = { ...aftermath, fighters: aftermath.fighters.map((fighter) => ({ ...fighter, lastingInjuries: ["lost-eye"] })) };
    const told = (await steps()).map((step) => ({ ...step, events: step.events.map((event) => (event.type === "battleRecorded" ? { ...event, aftermath: maimed } : event)) }));
    expect(statisticsModel(told, "campaign", MOB, ctx).sheet?.champion?.lastingInjuries).toEqual(["lost-eye"]);
  });

  it("tell of a battle who fell to whom, what became of them, whom they fought and what it brought", async () => {
    const { fight, steps } = game();
    await fight("fightOnBoard");
    const told = await steps();
    const { aftermath, falls } = campaignStatistics(told).battles[0] ?? expect.fail("No battle");
    const [first, second] = aftermath.fighters;
    const ledger = { lootId: "devils-ledger-page", amount: 1, funds: 80 };
    const changed: AftermathRecord = {
      ...aftermath,
      underdog: { ratingGap: 5, funds: 30, experience: 1 },
      loot: [{ lootId: "mammons-gold", amount: 40, funds: 40 }, ledger],
      fighters: aftermath.fighters.map((fighter) => (fighter === first ? { ...fighter, takenOutBy: "Imps", injuryId: "lost-eye", advances: [{ statId: "move", amount: 1 }] } : { ...fighter, takenOutBy: null, injuryId: null })),
    };
    const fallen: TacticalFact = { type: "fighterDown", fighterId: first?.fighterId ?? "", by: enemyIdIn(told) };
    const retold = told.map((step) => ({
      ...step,
      events: step.events.map((event) => (event.type === "battleRecorded" ? { ...event, aftermath: changed } : event.type === "battleFought" ? { ...event, course: { ...event.course, events: [...event.course.events, fallen] } } : event)),
    }));
    const { sheet } = statisticsModel(retold, "last", MOB, ctx);
    const row = (id: string | undefined) => sheet?.fighters.find(({ fighterId }) => fighterId === id);
    expect(row(first?.fighterId)?.fell).toContain("Imp");
    expect(row(first?.fighterId)?.fell).toContain("lost an eye");
    expect(row(first?.fighterId)?.details.join()).toContain("+1 Move");
    expect(row(second?.fighterId)?.fell).toBeNull();
    const enemies = sheet?.parts.find(({ label }) => label === "Whom you fought")?.rows;
    expect(enemies?.map(({ label }) => label)).toEqual(["Imp ×4", "Fiend"]);
    expect(falls?.enemies).toHaveLength(5);
    const brought = sheet?.parts.find(({ label }) => label === "What it brought")?.rows;
    expect(brought?.map(({ amount }) => amount)).toEqual(["+40 gold", "+80 gold", "+30 gold"]);
  });

  it("tell of a quick battle who fought and what became of them, and say why there is no more", async () => {
    const { controller, fight, session, sheet } = game();
    await fight("fight");
    await controller.handle({ type: "showStatistics", of: "last" });
    const { fighters, champion, note, tallies } = sheet();
    const fought = session.state.lastAftermath?.fighters ?? [];
    expect(champion).toBeNull();
    expect(note).not.toBeNull();
    expect(fighters.map(({ fighterId }) => fighterId)).toEqual(fought.map(({ fighterId }) => fighterId));
    expect(fighters.every(({ dealt }) => dealt === null)).toBe(true);
    expect(fighters.map(({ fell }) => fell !== null)).toEqual(fought.map(({ takenOutBy }) => takenOutBy !== null));
    expect(tallies.map(({ value }) => value), "nothing is left blank").not.toContain("—");
    expect(part(sheet(), "Whom you fought")).toEqual([]);
  });

  it("have something to say of a campaign that has only begun", async () => {
    const { controller, sheet } = game({ timed: false });
    await controller.handle({ type: "showStatistics", of: "last" });
    expect(sheet()).toMatchObject({ champion: null, fighters: [], parts: [] });
    expect(tally(sheet(), "Bought")).toBe("0");
  });

  it("list what was bought, the most often first, and what it cost", async () => {
    const { controller, sheet } = game();
    await controller.handle({ type: "raise", improvementId: "bonesetters-tent" });
    for (const recruitId of ["looter", "rioter", "rioter"]) await controller.handle({ type: "hire", recruitId });
    await controller.handle({ type: "showStatistics", of: "campaign" });
    const [fighters, buildings, ...others] = part(sheet(), "What was bought");
    expect(fighters?.detail).toBe("Rioter ×2, Looter ×1");
    expect(buildings?.detail).toContain("×1");
    expect(others).toEqual([]);
  });

  it("are fetched once while open, and show that they are being counted meanwhile", async () => {
    let asked = 0;
    let answer: () => void = () => undefined;
    const store = new MemoryCampaignStore();
    const slow: CampaignStore = {
      load: () => store.load(),
      save: (state, step) => store.save(state, step),
      steps: () => {
        asked += 1;
        return new Promise((resolve) => {
          answer = () => resolve(store.steps());
        });
      },
    };
    const { controller, statistics, view } = game({ store: slow });
    const opening = controller.handle({ type: "showStatistics", of: "campaign" });
    expect(statistics()).toMatchObject({ choices: [], sheet: null });
    answer();
    await opening;
    expect(statistics().sheet).not.toBeNull();
    await controller.handle({ type: "showStatistics", of: "campaign" });
    expect(asked).toBe(1);
    await controller.handle({ type: "closeStatistics" });
    const again = controller.handle({ type: "showStatistics", of: "campaign" });
    await controller.handle({ type: "closeStatistics" });
    answer();
    await again;
    expect(view.last.statistics).toBeNull();
  });

  it("give way to a notice where the steps can't be read", async () => {
    const store = new MemoryCampaignStore();
    const broken: CampaignStore = { load: () => store.load(), save: (state, step) => store.save(state, step), steps: () => Promise.reject(new Error("offline")) };
    const { controller, view } = game({ store: broken });
    await controller.handle({ type: "showStatistics", of: "campaign" });
    expect(view.last.statistics).toBeNull();
    expect(view.last.notice).not.toBeNull();
  });
});
