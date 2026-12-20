import { describe, expect, it, vi } from "vitest";
import { fighterScope, referenceFrom, warbandScope } from "../../../src/domain/model/abilities";
import { updateFighterAftermath } from "../../../src/domain/model/aftermath";
import type { AftermathRecord } from "../../../src/domain/model/aftermath";
import { addLedgerEntry, openLedger } from "../../../src/domain/model/campaign";
import { isRecovering } from "../../../src/domain/model/fighter";
import { adjustStat } from "../../../src/domain/model/stats";
import { onEvent } from "../../../src/domain/ports/eventBus";
import { chance, pickFrom, rollBetween } from "../../../src/domain/ports/randomSource";
import { runSteps } from "../../../src/domain/rules/postBattle";
import type { PostBattleContext } from "../../../src/domain/rules/postBattle";
import { rosterFromDraft } from "../../../src/domain/rules/roster";
import { SimpleEventBus } from "../../../src/infrastructure/events/simpleEventBus";
import { ScriptedRandom, context, newCampaign } from "../support/fixtures";

describe("stats", () => {
  const move = { id: "move", label: "Move", min: 1, max: 8 };

  it("changes one stat and keeps it inside its limits", () => {
    expect(adjustStat({ move: 4, fight: 3 }, move, 2)).toEqual({ move: 6, fight: 3 });
    expect(adjustStat({ move: 7 }, move, 5)).toEqual({ move: 8 });
    expect(adjustStat({ move: 1 }, move, -3)).toEqual({ move: 1 });
    expect(adjustStat({}, move, 2)).toEqual({ move: 2 });
  });
});

describe("abilities", () => {
  it("turns a grant into a reference with a scope and default parameters", () => {
    expect(referenceFrom({ id: "riot" }, warbandScope())).toEqual({
      id: "riot",
      params: {},
      scope: { kind: "warband" },
    });
    expect(referenceFrom({ id: "cry", params: { range: 3 } }, fighterScope("f1"))).toEqual({
      id: "cry",
      params: { range: 3 },
      scope: { kind: "fighters", fighterIds: ["f1"] },
    });
  });
});

describe("randomness helpers", () => {
  it("rolls whole numbers inside the range", () => {
    expect(rollBetween(new ScriptedRandom([0]), 1, 6)).toBe(1);
    expect(rollBetween(new ScriptedRandom([0.9999]), 1, 6)).toBe(6);
  });

  it("picks from a list and refuses an empty one", () => {
    expect(pickFrom(new ScriptedRandom([0.5]), ["a", "b", "c"])).toBe("b");
    expect(() => pickFrom(new ScriptedRandom([0.5]), [])).toThrow();
  });

  it("answers a chance", () => {
    expect(chance(new ScriptedRandom([0.2]), 0.3)).toBe(true);
    expect(chance(new ScriptedRandom([0.4]), 0.3)).toBe(false);
  });
});

describe("events", () => {
  it("lets a listener hear one type of event only, until it unsubscribes", () => {
    const bus = new SimpleEventBus<{ type: "a"; n: number } | { type: "b" }>();
    const heard = vi.fn();
    const stop = onEvent(bus, "a", heard);
    bus.publish({ type: "b" });
    bus.publish({ type: "a", n: 1 });
    stop();
    bus.publish({ type: "a", n: 2 });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(heard).toHaveBeenCalledWith({ type: "a", n: 1 });
  });
});

describe("campaign helpers", () => {
  it("opens a ledger and adds entries", () => {
    const ledger = addLedgerEntry(openLedger(50), { kind: "hire", subjectId: "f1", amount: -30 });
    expect(ledger).toEqual({ opening: 50, entries: [{ kind: "hire", subjectId: "f1", amount: -30 }] });
  });

  it("tells a recovering fighter apart", () => {
    const [fighter] = newCampaign().warband.fighters;
    if (!fighter) throw new Error("no fighter");
    expect(isRecovering(fighter)).toBe(false);
    expect(isRecovering({ ...fighter, condition: { kind: "recovering", injuryId: "x", battlesToMiss: 1 } })).toBe(true);
  });

  it("updates one fighter's aftermath entry only", () => {
    const entry = {
      fighterId: "a",
      name: "A",
      takenOutBy: null,
      injuryId: null,
      died: false,
      experienceGained: 0,
      advances: [],
    };
    const record = { fighters: [entry, { ...entry, fighterId: "b" }] } as unknown as AftermathRecord;
    const updated = updateFighterAftermath(record, "b", (e) => ({ ...e, experienceGained: 3 }));
    expect(updated.fighters.map((f) => f.experienceGained)).toEqual([0, 3]);
  });

  it("runs post-battle steps in order", () => {
    const order: string[] = [];
    const step = (id: string) => ({ id, apply: (c: PostBattleContext) => (order.push(id), c) });
    runSteps([step("one"), step("two")], {} as PostBattleContext);
    expect(order).toEqual(["one", "two"]);
  });
});

describe("the battle-ready roster", () => {
  it("drops every source and every sign of the home", () => {
    const state = newCampaign(context());
    const roster = rosterFromDraft(
      {
        fighters: [
          {
            id: "f1",
            name: "Meg",
            recruitId: "leader",
            stats: { move: 4 },
            equipment: [
              { equipmentId: "sword", fromImprovementId: null },
              { equipmentId: "cleaver", fromImprovementId: "cauldron-forge" },
            ],
            statChanges: [{ statId: "move", amount: 1, improvementId: "x" }],
          },
        ],
        abilities: [
          {
            reference: { id: "tocsin", params: {}, scope: { kind: "warband" } },
            source: { kind: "home", improvementId: "bell" },
          },
        ],
      },
      state.warband,
      42,
    );
    expect(roster).toEqual({
      warbandId: state.warband.id,
      warbandName: state.warband.name,
      warbandTypeId: state.warband.typeId,
      rating: 42,
      fighters: [{ id: "f1", name: "Meg", recruitId: "leader", stats: { move: 4 }, equipment: ["sword", "cleaver"] }],
      abilities: [{ id: "tocsin", params: {}, scope: { kind: "warband" } }],
    });
    expect(JSON.stringify(roster)).not.toMatch(/forge|bell|source|improvement/);
  });
});
