import { describe, expect, it } from "vitest";
import type { LentToBattles } from "../../../src/composition/composeGame";
import { composeGame } from "../../../src/composition/composeGame";
import type { Theme } from "../../../src/domain/model/theme";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { MemoryCampaignStore } from "../../../src/infrastructure/storage/memoryCampaignStore";
import { HeadlessStrategicView } from "../../../src/presentation/headless/headlessStrategicView";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { RecordingNavigator, WITH_A_TENT, context, newCampaign, withFunds } from "../support/fixtures";

function host(overrides: { theme?: Theme; store?: MemoryCampaignStore; isAdmin?: boolean } = {}) {
  return {
    view: new HeadlessStrategicView(),
    store: overrides.store ?? new MemoryCampaignStore(),
    random: new SeededRandom(9),
    navigator: new RecordingNavigator(),
    ...(overrides.theme ? { theme: overrides.theme } : {}),
    ...(overrides.isAdmin === undefined ? {} : { isAdmin: overrides.isAdmin }),
  };
}

describe("composition root", () => {
  it("starts a new looting Hell campaign by default, draws it and saves it", () => {
    const services = host();
    const game = composeGame(services);
    game.start();
    expect(game.session.state.themeId).toBe(LOOTING_HELL.id);
    expect(services.view.last.screen.kind).toBe("camp");
    expect(services.store.load()).toBe(game.session.state);
  });

  it("continues a saved campaign of the same theme", () => {
    const saved = withFunds(newCampaign(context()), 999);
    const game = composeGame(host({ store: new MemoryCampaignStore(saved) }));
    expect(game.session.state).toBe(saved);
  });

  it("ignores a save from another theme", () => {
    const saved = newCampaign(context(DIVINE));
    const game = composeGame(host({ store: new MemoryCampaignStore(saved) }));
    expect(game.session.state.themeId).toBe(LOOTING_HELL.id);
  });

  it("autosaves every change and stops when asked", () => {
    const services = host({ theme: WITH_A_TENT });
    const game = composeGame(services);
    const stop = game.start();
    services.view.perform({ type: "raise", improvementId: "bonesetters-tent" });
    expect(services.store.load()?.home.levels["bonesetters-tent"]).toBe(2);
    stop();
    services.view.perform({ type: "raise", improvementId: "bonesetters-tent" });
    expect(services.store.load()?.home.levels["bonesetters-tent"]).toBe(2);
  });

  it("plays a whole loop with the simulated battle", async () => {
    const services = host();
    const game = composeGame(services);
    game.start();
    await game.controller.handle({ type: "goTo", phase: "board" });
    await game.controller.handle({ type: "chooseMission", missionId: "toll-gate" });
    for (const { id } of game.session.state.warband.fighters) await game.controller.handle({ type: "toggleMuster", fighterId: id });
    await game.controller.handle({ type: "fight" });
    expect(services.view.last.screen.kind).toBe("aftermath");
    await game.controller.handle({ type: "enterCamp" });
    expect(services.store.load()?.phase).toBe("camp");
  });

  it("goes on with a saved game whose fighters' types were deleted since", async () => {
    const [band, ...others] = LOOTING_HELL.warbandTypes;
    if (!band) throw new Error("No warbands");
    const [kept] = band.recruits;
    if (!kept) throw new Error("No fighter types");
    const saved = newCampaign(context());
    const orphans = saved.warband.fighters.filter((fighter) => fighter.recruitId !== kept.id);
    expect(orphans.length).toBeGreaterThan(0);
    const theme = { ...LOOTING_HELL, warbandTypes: [{ ...band, recruits: [kept], startingRoster: [] }, ...others] };
    const services = host({ theme, store: new MemoryCampaignStore(saved) });
    const game = composeGame(services);
    game.start();
    expect(game.session.state.warband).toEqual(saved.warband);

    await game.controller.handle({ type: "goTo", phase: "board" });
    await game.controller.handle({ type: "chooseMission", missionId: "toll-gate" });
    for (const { id } of orphans) await game.controller.handle({ type: "toggleMuster", fighterId: id });
    expect(game.session.state.musterSelection).toHaveLength(orphans.length);
    await game.controller.handle({ type: "fight" });
    expect(services.view.last.screen.kind).toBe("aftermath");
    await game.controller.handle({ type: "enterCamp" });
    expect(services.view.last.screen.kind).toBe("camp");
    expect(game.session.state.warband.battlesPlayed).toBe(1);
  });

  it("offers debug mode only to an admin, and its gold is saved like any change", () => {
    const player = host();
    composeGame(player).start();
    expect(player.view.last.debug).toBeNull();

    const tester = host({ isAdmin: true });
    const game = composeGame(tester);
    game.start();
    const addGold = tester.view.last.debug?.actions[0];
    if (!addGold) throw new Error("No debug tools offered");
    const before = game.session.state.funds;
    tester.view.perform(addGold.intent);
    expect(tester.store.load()?.funds).toBeGreaterThan(before);
    expect(tester.view.last.funds.amount).toBe(String(tester.store.load()?.funds));
  });

  it("offers to give the band relics and missions done only to an admin", () => {
    const player = host();
    composeGame(player).start();
    expect(player.view.last.debug).toBeNull();
    const tester = host({ isAdmin: true });
    composeGame(tester).start();
    const milestoneIds = tester.view.last.debug?.milestones?.groups.map(({ choices }) => choices[0]?.id ?? "") ?? [];
    expect(milestoneIds.length).toBeGreaterThan(1);
    tester.view.perform({ type: "setMilestones", milestoneIds });
    expect(tester.store.load()?.warband).toMatchObject({ stash: expect.arrayContaining([{ lootId: expect.any(String), amount: 1 }]), missionsDone: [expect.any(String)] });
    expect(tester.view.last.debug?.milestones?.groups.flatMap(({ choices }) => choices.filter(({ isOn }) => isOn).map(({ id }) => id))).toEqual(milestoneIds);
  });

  it("offers to give fighters statuses only to an admin", () => {
    const statuses = ({ view }: ReturnType<typeof host>) => {
      const { screen } = view.last;
      return screen.kind === "camp" ? screen.roster.flatMap((row) => row.statuses.map((status) => ({ ...status, fighterId: row.fighterId }))) : [];
    };
    const player = host();
    composeGame(player).start();
    expect(statuses(player)).toEqual([]);
    const tester = host({ isAdmin: true });
    composeGame(tester).start();
    const [wound] = statuses(tester);
    if (!wound) throw new Error("No statuses offered");
    tester.view.perform({ type: "setStatuses", fighterId: wound.fighterId, statusIds: [wound.id] });
    expect(tester.store.load()?.warband.fighters[0]?.condition.kind).toBe("recovering");
  });

  it("offers to have a building gone only to an admin", () => {
    const tools = ({ view }: ReturnType<typeof host>) => {
      const { screen } = view.last;
      return screen.kind === "camp" ? screen.improvements.flatMap((card) => card.tools) : [];
    };
    const player = host({ theme: WITH_A_TENT });
    composeGame(player).start();
    expect(tools(player)).toEqual([]);
    const tester = host({ theme: WITH_A_TENT, isAdmin: true });
    composeGame(tester).start();
    const [remove] = tools(tester);
    if (!remove) throw new Error("No building can be removed");
    const before = tester.store.load();
    tester.view.perform(remove.intent);
    expect(tester.store.load()).toMatchObject({ home: { levels: {} }, funds: before?.funds });
    expect(tools(tester)).toEqual([]);
  });

  it("lets only an admin have villagers do what they are told", () => {
    for (const isAdmin of [false, true]) {
      const services = host({ isAdmin });
      composeGame(services).start();
      expect(services.view.last.screen).toMatchObject({ kind: "camp", promptsVillagers: isAdmin });
    }
  });

  it("lets only an admin end the battles on the board as picked, and go back in them", () => {
    const given: unknown[] = [];
    const boardBattles = ({ injuries, goesBack }: LentToBattles) => {
      given.push([injuries, goesBack]);
      return { fight: () => Promise.reject(new Error("not fought")) };
    };
    composeGame({ ...host(), boardBattles });
    composeGame({ ...host({ isAdmin: true }), boardBattles });
    expect(given).toEqual([[null, false], [context().ruleset.injuries, true]]);
  });

  it("lends the battles on the board the cards of those sent to them, as the campaign stands", () => {
    let lent: LentToBattles | undefined;
    const boardBattles = (given: LentToBattles) => {
      lent = given;
      return { fight: () => Promise.reject(new Error("not fought")) };
    };
    const store = new MemoryCampaignStore(newCampaign(context()));
    const { session } = composeGame({ ...host({ store }), boardBattles });
    const [first] = session.state.warband.fighters;
    expect(lent?.fighterInBattle(first!.id), "nobody is sent yet").toBeNull();
    session.dispatch({ type: "chooseMission", missionId: "toll-gate" });
    session.dispatch({ type: "toggleMuster", fighterId: first!.id });
    expect(lent?.fighterInBattle(first!.id)).toMatchObject({ fighterId: first!.id, name: first!.name });
  });

  it("refuses a broken theme or one without warbands", () => {
    expect(() => composeGame(host({ theme: { ...DIVINE, abilities: [] } }))).toThrow(/broken:\n.*unknown ability "ward"/);
    expect(() => composeGame(host({ theme: { ...DIVINE, warbandTypes: [] } }))).toThrow(/no warband types/);
  });
});
