import { describe, expect, it } from "vitest";
import { composeGame } from "../../../src/composition/composeGame";
import type { Theme } from "../../../src/domain/model/theme";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { MemoryCampaignStore } from "../../../src/infrastructure/storage/memoryCampaignStore";
import { HeadlessStrategicView } from "../../../src/presentation/headless/headlessStrategicView";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { RecordingNavigator, context, newCampaign, withFunds } from "../support/fixtures";

function host(overrides: { theme?: Theme; store?: MemoryCampaignStore } = {}) {
  return {
    view: new HeadlessStrategicView(),
    store: overrides.store ?? new MemoryCampaignStore(),
    random: new SeededRandom(9),
    navigator: new RecordingNavigator(),
    ...(overrides.theme ? { theme: overrides.theme } : {}),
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
    const services = host();
    const game = composeGame(services);
    const stop = game.start();
    services.view.perform({ type: "raise", improvementId: "gaping-jaw" });
    expect(services.store.load()?.home.levels["gaping-jaw"]).toBe(1);
    stop();
    services.view.perform({ type: "raise", improvementId: "gaping-jaw" });
    expect(services.store.load()?.home.levels["gaping-jaw"]).toBe(1);
  });

  it("plays a whole loop with the simulated battle", async () => {
    const services = host();
    const game = composeGame(services);
    game.start();
    await game.controller.handle({ type: "goTo", phase: "muster" });
    await game.controller.handle({ type: "fight" });
    expect(services.view.last.screen.kind).toBe("aftermath");
    await game.controller.handle({ type: "enterCamp" });
    expect(services.store.load()?.phase).toBe("camp");
  });

  it("refuses a broken theme or one without warbands", () => {
    expect(() => composeGame(host({ theme: { ...DIVINE, abilities: [] } }))).toThrow(/broken:\n.*unknown ability "ward"/);
    expect(() => composeGame(host({ theme: { ...DIVINE, warbandTypes: [] } }))).toThrow(/no warband types/);
  });
});
