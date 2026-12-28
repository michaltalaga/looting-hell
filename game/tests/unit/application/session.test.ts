import { describe, expect, it, vi } from "vitest";
import { startAutosave } from "../../../src/application/autosave";
import { StrategicController } from "../../../src/application/strategicController";
import type { BattleEncounter } from "../../../src/domain/contracts/battleEncounter";
import type { BattleReadyRoster } from "../../../src/domain/contracts/battleReadyRoster";
import type { BattleReportSource } from "../../../src/domain/ports/battleReportSource";
import { MemoryCampaignStore } from "../../../src/infrastructure/storage/memoryCampaignStore";
import { HeadlessStrategicView } from "../../../src/presentation/headless/headlessStrategicView";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { NOW, RecordingNavigator, context, newCampaign, report, sessionFor } from "../support/fixtures";

describe("campaign session", () => {
  it("announces the domain events and then the new state", () => {
    const { session, events } = sessionFor(context());
    session.dispatch({ type: "raise", improvementId: "gaping-jaw" });
    expect(events.map((e) => e.type)).toEqual(["improvementRaised", "fundsSpent", "stateChanged"]);
    expect(session.state.home.levels["gaping-jaw"]).toBe(1);
  });

  it("numbers its steps from the campaign's opening, with the time and what happened in each", () => {
    const { session, events } = sessionFor(context());
    const opened = session.state;
    session.open();
    session.dispatch({ type: "raise", improvementId: "gaping-jaw" });
    session.open();
    const steps = events.flatMap((event) => (event.type === "stateChanged" ? [event.step] : []));
    expect(steps.map(({ number, at }) => [number, at])).toEqual([[1, NOW], [2, NOW]]);
    expect(steps[0]?.events).toEqual([{ type: "campaignOpened", campaign: opened }]);
    expect(steps[1]?.events.map(({ type }) => type)).toEqual(["improvementRaised", "fundsSpent"]);
    expect(session.state.steps).toBe(2);
  });

  it("takes no step for a command that changes nothing", () => {
    const { session, events } = sessionFor(context());
    expect(session.dispatch({ type: "updateFighters" }).ok).toBe(true);
    expect(events).toEqual([]);
  });

  it("announces a refusal and keeps the state", () => {
    const { session, events } = sessionFor(context());
    const before = session.state;
    const outcome = session.dispatch({ type: "hire", recruitId: "leader" });
    expect(outcome.ok).toBe(false);
    expect(session.state).toBe(before);
    expect(events).toEqual([
      {
        type: "commandRefused",
        command: { type: "hire", recruitId: "leader" },
        refusal: { code: "notHireable", recruitId: "leader" },
      },
    ]);
  });

  it("previews the muster for the current state", () => {
    const { session } = sessionFor(context());
    session.dispatch({ type: "chooseMission", missionId: "toll-gate" });
    expect(session.musterPreview().roster.fighters).toHaveLength(0);
    for (const { id } of session.state.warband.fighters.slice(0, 2)) session.dispatch({ type: "toggleMuster", fighterId: id });
    expect(session.musterPreview().roster.fighters).toHaveLength(2);
  });
});

describe("autosave", () => {
  it("saves every new state until stopped", () => {
    const { session, bus } = sessionFor(context());
    const store = new MemoryCampaignStore();
    const stop = startAutosave(bus, store);
    session.dispatch({ type: "raise", improvementId: "gaping-jaw" });
    expect(store.load()).toBe(session.state);
    stop();
    session.dispatch({ type: "raise", improvementId: "gaping-jaw" });
    expect(store.load()?.home.levels["gaping-jaw"]).toBe(1);
  });
});

function controllerFor(battles: BattleReportSource, boardBattles: BattleReportSource = { fight: vi.fn() }, onBattleFailure = vi.fn()) {
  const ctx = context();
  const { session, bus } = sessionFor(ctx);
  const view = new HeadlessStrategicView();
  const navigator = new RecordingNavigator();
  const store = new MemoryCampaignStore();
  const controller = new StrategicController({ session, context: ctx, bus, view, battles, boardBattles, onBattleFailure, dice: new SeededRandom(5), steps: () => store.steps(), navigator });
  startAutosave(bus, store);
  const stop = controller.start();
  return { session, view, controller, stop, navigator };
}

/** Takes the first mission and picks everyone for it, as a player clicking through the line-up. */
async function setOut({ controller, session }: Pick<ReturnType<typeof controllerFor>, "controller" | "session">): Promise<void> {
  await controller.handle({ type: "chooseMission", missionId: "toll-gate" });
  for (const { id } of session.state.warband.fighters) await controller.handle({ type: "toggleMuster", fighterId: id });
}

const reportingBattle = (sessionState: () => ReturnType<typeof newCampaign>): BattleReportSource => ({
  fight: async (roster: BattleReadyRoster) => report(sessionState(), { fighters: roster.fighters.map((f) => f.id) }),
});

describe("strategic controller", () => {
  it("draws the campaign as soon as it starts and again after each change", () => {
    const { view } = controllerFor({ fight: vi.fn() });
    expect(view.last.screen.kind).toBe("camp");
    view.perform({ type: "chooseMission", missionId: "toll-gate" });
    expect(view.last.screen.kind).toBe("muster");
    expect(view.renderCount).toBe(2);
  });

  it("turns a refusal into a notice, and clears it on the next change or on dismissal", () => {
    const { view } = controllerFor({ fight: vi.fn() });
    view.perform({ type: "heal", fighterId: "ghost" });
    expect(view.last.notice).toBe("That fighter isn't in the warband.");
    view.perform({ type: "dismissNotice" });
    expect(view.last.notice).toBeNull();
    view.perform({ type: "hire", recruitId: "leader" });
    view.perform({ type: "raise", improvementId: "gaping-jaw" });
    expect(view.last.notice).toBeNull();
  });

  it("keeps a battle's details open until they are closed or the player moves on", async () => {
    let state = () => newCampaign(context());
    const { session, controller, view } = controllerFor(reportingBattle(() => state()));
    state = () => session.state;
    const areOpen = () => view.last.screen.kind === "aftermath" && view.last.screen.details.isOpen;
    const fight = async () => {
      await setOut({ controller, session });
      await controller.handle({ type: "fight" });
    };
    await fight();
    expect(areOpen()).toBe(false);
    await controller.handle({ type: "showDetails" });
    expect(areOpen()).toBe(true);
    await controller.handle({ type: "closeDetails" });
    expect(areOpen()).toBe(false);
    await controller.handle({ type: "showDetails" });
    await controller.handle({ type: "enterCamp" });
    await fight();
    expect(areOpen(), "after the next battle").toBe(false);
  });

  it("fights with the sealed roster and records the report", async () => {
    let state = () => newCampaign(context());
    const fight = vi.fn((roster: BattleReadyRoster) => reportingBattle(state).fight(roster));
    const { session, controller, view } = controllerFor({ fight });
    state = () => session.state;
    await setOut({ controller, session });
    const pending = controller.handle({ type: "fight" });
    expect(view.last.busy).toBe(true);
    await controller.handle({ type: "fight" });
    await pending;
    expect(fight).toHaveBeenCalledTimes(1);
    expect(fight.mock.calls[0]?.[0].fighters).toHaveLength(6);
    expect(session.state.phase).toBe("aftermath");
    expect(view.last.busy).toBe(false);
  });

  it("starts the mission on the hex board with the board's own battle, leaving the quick one alone", async () => {
    let state = () => newCampaign(context());
    const quick = vi.fn();
    const board = vi.fn((roster: BattleReadyRoster, _encounter?: BattleEncounter) => reportingBattle(state).fight(roster));
    const { session, controller } = controllerFor({ fight: quick }, { fight: board });
    state = () => session.state;
    await setOut({ controller, session });
    await controller.handle({ type: "fightOnBoard" });
    expect(board).toHaveBeenCalledTimes(1);
    expect(board.mock.calls[0]?.[1]).toMatchObject({ name: "Rob the toll-gate", opposition: { name: "Toll-imps" } });
    expect(quick).not.toHaveBeenCalled();
    expect(session.state.phase).toBe("aftermath");
  });

  it("has the battle on the hex board made ready while those who go are seen setting out, to open only then, and takes nothing else meanwhile", async () => {
    let state = () => newCampaign(context());
    let isOpen = false;
    const board = vi.fn(async (roster: BattleReadyRoster, _encounter?: BattleEncounter, opens?: Promise<void>) => {
      await opens;
      isOpen = true;
      return reportingBattle(state).fight(roster);
    });
    const { session, controller, view } = controllerFor({ fight: vi.fn() }, { fight: board });
    state = () => session.state;
    let arrive = () => {};
    const setsOut = vi.spyOn(view, "setOut").mockImplementation(() => new Promise((resolve) => (arrive = resolve)));
    await setOut({ controller, session });
    const pending = controller.handle({ type: "fightOnBoard" });
    await controller.handle({ type: "fightOnBoard" });
    expect(setsOut).toHaveBeenCalledTimes(1);
    expect(board).toHaveBeenCalledTimes(1);
    expect(isOpen).toBe(false);
    expect(view.last.busy).toBe(false);
    arrive();
    await pending;
    expect(isOpen).toBe(true);
    expect(board).toHaveBeenCalledTimes(1);
    expect(session.state.phase).toBe("aftermath");
  });

  it("tells that a battle can't be fought only once those who go have been seen setting out", async () => {
    const { session, controller, view } = controllerFor({ fight: vi.fn() }, { fight: () => Promise.reject(new Error("no board")) });
    let arrive = () => {};
    vi.spyOn(view, "setOut").mockImplementation(() => new Promise((resolve) => (arrive = resolve)));
    await setOut({ controller, session });
    const pending = controller.handle({ type: "fightOnBoard" });
    await Promise.resolve();
    expect(view.last.notice).toBeNull();
    arrive();
    await pending;
    expect(view.last.notice).not.toBeNull();
    expect(view.last.busy).toBe(false);
  });

  it("opens the battle even where those who go can't be shown setting out", async () => {
    let state = () => newCampaign(context());
    const { session, controller, view } = controllerFor({ fight: vi.fn() }, { fight: (roster, _encounter, opens) => (opens as Promise<void>).then(() => reportingBattle(state).fight(roster)) });
    state = () => session.state;
    vi.spyOn(view, "setOut").mockRejectedValue(new Error("no picture"));
    await setOut({ controller, session });
    await controller.handle({ type: "fightOnBoard" });
    expect(session.state.phase).toBe("aftermath");
  });

  it("shows nobody setting out where the battle is rolled out at once, or can't be fought", async () => {
    let state = () => newCampaign(context());
    const { session, controller, view } = controllerFor(reportingBattle(() => state()), { fight: vi.fn() });
    state = () => session.state;
    const setsOut = vi.spyOn(view, "setOut");
    await controller.handle({ type: "chooseMission", missionId: "toll-gate" });
    await controller.handle({ type: "fightOnBoard" });
    await setOut({ controller, session });
    await controller.handle({ type: "fight" });
    expect(session.state.phase).toBe("aftermath");
    expect(setsOut).not.toHaveBeenCalled();
  });

  it("refuses to fight with nobody", async () => {
    const fight = vi.fn();
    const { controller, view } = controllerFor({ fight });
    await controller.handle({ type: "chooseMission", missionId: "toll-gate" });
    await controller.handle({ type: "fight" });
    expect(fight).not.toHaveBeenCalled();
    expect(view.last.notice).toBe("Choose at least one fighter.");
  });

  it("tells the player what to do when a battle breaks down, and whoever makes the game what broke", async () => {
    const crash = new Error("engine crashed");
    const onBattleFailure = vi.fn();
    const { controller, view, session } = controllerFor({ fight: () => Promise.reject(crash) }, undefined, onBattleFailure);
    await setOut({ controller, session });
    await controller.handle({ type: "fight" });
    expect(view.last.notice).toBeTruthy();
    expect(view.last.notice).not.toContain(crash.message);
    expect(onBattleFailure).toHaveBeenCalledExactlyOnceWith(crash);
    expect(view.last.busy).toBe(false);
    expect(session.state.phase).toBe("muster");
  });

  it("leaves for the main menu, keeping the campaign as it is", () => {
    const { view, session, navigator } = controllerFor({ fight: vi.fn() });
    view.perform({ type: "raise", improvementId: "gaping-jaw" });
    view.perform({ type: "toMainMenu" });
    expect(navigator.opened).toEqual([{ page: "title", query: undefined }]);
    expect(session.state.home.levels["gaping-jaw"]).toBe(1);
  });

  it("stops listening when stopped", () => {
    const { view, stop } = controllerFor({ fight: vi.fn() });
    stop();
    view.perform({ type: "chooseMission", missionId: "toll-gate" });
    expect(view.renderCount).toBe(1);
  });
});

describe("headless view", () => {
  it("refuses to show a model before the first render", () => {
    expect(() => new HeadlessStrategicView().last).toThrow(/Nothing has been rendered/);
  });
});
