import { describe, expect, it, vi } from "vitest";
import { previewMuster } from "../../../src/application/queries";
import { reportProblem } from "../../../src/application/reportCheck";
import { SimulatedBattle, STANDARD_SIMULATION } from "../../../src/infrastructure/battle/simulatedBattle";
import { SimpleEventBus } from "../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { KeyValueCampaignStore, SAVE_VERSION } from "../../../src/infrastructure/storage/keyValueCampaignStore";
import type { KeyValueStorage } from "../../../src/infrastructure/storage/keyValueCampaignStore";
import { MemoryCampaignStore } from "../../../src/infrastructure/storage/memoryCampaignStore";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { ScriptedRandom, context, mustered, newCampaign } from "../support/fixtures";

describe("seeded random", () => {
  it("repeats for the same seed and stays in [0, 1)", () => {
    const a = new SeededRandom(42);
    const b = new SeededRandom(42);
    const values = Array.from({ length: 1000 }, () => a.next());
    expect(values).toEqual(Array.from({ length: 1000 }, () => b.next()));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(new SeededRandom(43).next()).not.toBe(values[0]);
  });
});

describe("simple event bus", () => {
  it("delivers to every listener in order, and lets a listener leave mid-delivery", () => {
    const bus = new SimpleEventBus<{ type: "tick" }>();
    const heard: string[] = [];
    const stopFirst = bus.subscribe(() => {
      heard.push("first");
      stopFirst();
    });
    bus.subscribe(() => heard.push("second"));
    bus.publish({ type: "tick" });
    bus.publish({ type: "tick" });
    expect(heard).toEqual(["first", "second", "second"]);
  });
});

class MapStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

describe("campaign stores", () => {
  const state = newCampaign();

  it("keeps the campaign as versioned JSON under one key", () => {
    const storage = new MapStorage();
    const store = new KeyValueCampaignStore(storage, "save");
    expect(store.load()).toBeNull();
    store.save(state);
    expect(JSON.parse(storage.items.get("save") ?? "")).toEqual({ version: SAVE_VERSION, state });
    expect(store.load()).toEqual(state);
    store.clear();
    expect(store.load()).toBeNull();
  });

  it("ignores broken and outdated saves", () => {
    const storage = new MapStorage();
    const store = new KeyValueCampaignStore(storage, "save");
    storage.setItem("save", "{not json");
    expect(store.load()).toBeNull();
    storage.setItem("save", JSON.stringify({ version: SAVE_VERSION + 1, state }));
    expect(store.load()).toBeNull();
    storage.setItem("save", JSON.stringify({ version: SAVE_VERSION }));
    expect(store.load()).toBeNull();
  });

  it("keeps the campaign in memory", () => {
    const store = new MemoryCampaignStore(state);
    expect(store.load()).toBe(state);
    store.clear();
    expect(store.load()).toBeNull();
    store.save(state);
    expect(store.load()).toBe(state);
    expect(new MemoryCampaignStore().load()).toBeNull();
  });
});

describe("simulated battle", () => {
  const ctx = context();
  const { roster } = previewMuster(ctx, mustered(ctx));

  it("produces a report the campaign accepts", async () => {
    const state = mustered(ctx);
    const battle = new SimulatedBattle(ctx.theme, new SeededRandom(5));
    for (let i = 0; i < 50; i += 1) {
      const preview = previewMuster(ctx, state).roster;
      const report = await battle.fight(preview);
      expect(reportProblem(report, state.warband, ctx.theme)).toBeNull();
      expect(report.fighters.map((f) => f.fighterId)).toEqual(preview.fighters.map((f) => f.id));
      expect(report.rounds).toBeGreaterThanOrEqual(STANDARD_SIMULATION.rounds.min);
      expect(report.rounds).toBeLessThanOrEqual(STANDARD_SIMULATION.rounds.max);
    }
  });

  it("can roll a sweeping win with loot and abilities", async () => {
    const lucky = await new SimulatedBattle(ctx.theme, new ScriptedRandom([0])).fight(roster);
    expect(lucky.winnerWarbandId).toBeNull();
    const report = await new SimulatedBattle(ctx.theme, new ScriptedRandom([0.99]), {
      ...STANDARD_SIMULATION,
      drawChance: 0,
      lootCarriedChance: 1,
      itemChance: 1,
      abilityUseChance: 1,
      takenOutChance: 0,
    }).fight(roster);
    expect(report.winnerWarbandId).toBe("rival");
    expect(report.loot[0]?.items.map((i) => i.lootId)).toEqual(["mammons-gold", "devils-ledger-page"]);
    expect(report.abilitiesUsed).toHaveLength(roster.abilities.length);
    expect(report.actions.some((a) => a.kind === "takedown")).toBe(true);
  });

  it("works for a theme without items and never rates a rival below zero", async () => {
    const divine = context(DIVINE);
    const pilgrims = previewMuster(divine, mustered(divine)).roster;
    const random = new ScriptedRandom([0]);
    const spy = vi.spyOn(random, "next");
    const report = await new SimulatedBattle(DIVINE, random, {
      ...STANDARD_SIMULATION,
      lootCarriedChance: 1,
      itemChance: 1,
    }).fight({ ...pilgrims, rating: 0 });
    expect(spy).toHaveBeenCalled();
    expect(report.participants[1]?.rating).toBe(0);
    expect(report.loot[0]?.items.map((i) => i.lootId)).toEqual(["grace"]);
  });
});
