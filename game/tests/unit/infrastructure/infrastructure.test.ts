import { describe, expect, it, vi } from "vitest";
import { encounterOf, previewMuster } from "../../../src/application/queries";
import { reportProblem } from "../../../src/application/reportCheck";
import { SimulatedBattle, STANDARD_SIMULATION } from "../../../src/infrastructure/battle/simulatedBattle";
import { onOwnComputer } from "../../../src/infrastructure/ownComputer";
import { SYSTEM_CLOCK } from "../../../src/infrastructure/time/systemClock";
import { SimpleEventBus } from "../../../src/infrastructure/events/simpleEventBus";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { MemoryCampaignStore } from "../../../src/infrastructure/storage/memoryCampaignStore";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { NOW, ScriptedRandom, context, mustered, newCampaign } from "../support/fixtures";

describe("seeded random", () => {
  it("repeats for the same seed and stays in [0, 1)", () => {
    const a = new SeededRandom(42);
    const b = new SeededRandom(42);
    const values = Array.from({ length: 1000 }, () => a.next());
    expect(values).toEqual(Array.from({ length: 1000 }, () => b.next()));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(new SeededRandom(43).next()).not.toBe(values[0]);
  });

  it("rolls the same again once put back to where it stood", () => {
    const random = new SeededRandom(42);
    random.next();
    const stood = random.position;
    const rolled = [random.next(), random.next()];
    random.position = stood;
    expect([random.next(), random.next()]).toEqual(rolled);
  });
});

describe("system clock", () => {
  it("tells the time as it is", () => {
    const before = Date.now();
    expect(SYSTEM_CLOCK.now()).toBeGreaterThanOrEqual(before);
  });
});

describe("own computer", () => {
  it("is the one that serves the game under its own name, never the live site or the browser tests' address", () => {
    expect(["localhost", "127.0.0.1", "lootinghell.com", "localhost.example.com"].filter((hostname) => onOwnComputer({ hostname }))).toEqual(["localhost"]);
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

describe("campaign stores", () => {
  const state = newCampaign();

  it("keeps the campaign in memory, and every step of it", async () => {
    const store = new MemoryCampaignStore(state);
    expect(store.load()).toBe(state);
    const empty = new MemoryCampaignStore();
    expect(empty.load()).toBeNull();
    const step = { number: 1, at: NOW, events: [] };
    empty.save(state, step);
    expect(empty.load()).toBe(state);
    expect(await empty.steps()).toEqual([step]);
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
      expect(reportProblem(report, state.warband, ctx)).toBeNull();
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
    expect(report.loot[0]?.items.map((i) => i.lootId)).toEqual(["mammons-gold", ctx.theme.loot.filter(({ kept }) => !kept).at(-1)?.id]);
    expect(report.abilitiesUsed).toHaveLength(roster.abilities.length);
    expect(report.actions.some((a) => a.kind === "takedown")).toBe(true);
  });

  it("has whoever still stands after a raid won bring home one thing each of what lay there, as far as that goes, and nobody anything from one lost", async () => {
    const toll = ctx.missions.mission("toll-gate")!;
    const hoard = { count: { min: 3, max: 3 }, goods: [{ loot: "silver-chalice", weight: 1 }] };
    const encounter = { ...encounterOf(ctx, toll), hoard };
    const brought = async (dice: number, tuning: Partial<typeof STANDARD_SIMULATION>) => {
      const { loot, fighters } = await new SimulatedBattle(ctx.theme, new ScriptedRandom([dice]), { ...STANDARD_SIMULATION, ...tuning }).fight(roster, encounter);
      return { items: loot[0]?.items ?? [], standing: fighters.filter(({ takenOut }) => !takenOut).map(({ fighterId }) => fighterId) };
    };
    const won = await brought(0, { drawChance: 0, takenOutChance: 0 });
    expect(won.items).toEqual(won.standing.slice(0, 3).map((by) => ({ lootId: "silver-chalice", amount: 1, by })));
    expect((await brought(0, { drawChance: 0, takenOutChance: 1 })).items).toEqual([]);
    expect((await brought(0.99, { drawChance: 0, takenOutChance: 0 })).items).toEqual([]);
  });

  it("is won with nobody hurt and nobody struck down where all who stand there let the warband pass, and rolled as ever where only some do", async () => {
    const toll = encounterOf(ctx, ctx.missions.mission("toll-gate")!);
    const guards = toll.opposition.fighters.map(({ id }) => id);
    const fought = (letBy: readonly string[], dice: number) => new SimulatedBattle(ctx.theme, new ScriptedRandom([dice]), { ...STANDARD_SIMULATION, takenOutChance: 1, drawChance: 0 }).fight(roster, { ...toll, letBy });
    for (const dice of [0, 0.5, 0.99]) {
      const report = await fought(guards, dice);
      expect(report.winnerWarbandId).toBe(roster.warbandId);
      expect(report.fighters.some(({ takenOut }) => takenOut !== null)).toBe(false);
      expect(report.actions.some(({ kind }) => kind === "takedown")).toBe(false);
    }
    const report = await fought(guards.slice(1), 0.99);
    expect(report.winnerWarbandId).toBe("rival");
    expect(report.fighters.every(({ takenOut }) => takenOut !== null)).toBe(true);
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
