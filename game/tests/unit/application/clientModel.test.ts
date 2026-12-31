import { describe, expect, it } from "vitest";
import { broughtHome } from "../../../src/application/presenters/broughtHome";
import { clientModel, clientTerms, relicHome } from "../../../src/application/presenters/clientModel";
import { lootOf } from "../../../src/application/presenters/lootLine";
import type { AftermathRecord, LootLine } from "../../../src/domain/model/aftermath";
import { relicWonBy } from "../../../src/domain/model/mission";
import { context } from "../support/fixtures";

const ctx = context();
const FIGHTER = { fighterId: "a", name: "Old Trui", takenOutBy: null, injuryId: null, died: false, experienceGained: 1, advances: [] };
const record = (more: Partial<AftermathRecord>): AftermathRecord => ({ reportId: "r", opponentName: "the guards", outcome: "won", rounds: 3, locationTag: null, fighters: [FIGHTER], loot: [], fundsGained: 0, underdog: null, ...more }) as AftermathRecord;
const relic = ctx.theme.missions.find((mission) => relicWonBy(mission, ctx.theme.loot))!;
const [bring, kill] = (["bring", "kill"] as const).map((type) => ctx.theme.missions.find((mission) => mission !== relic && mission.objective?.type === type)!);

describe("whoever has a mission done", () => {
  it("is named on its sheet, with what they pay for", () => {
    for (const mission of [bring!, kill!]) {
      const { name } = ctx.theme.clients!.find(({ id }) => id === mission.client)!;
      const terms = clientTerms(mission, ctx)!;
      expect(terms).toContain(name);
      expect(terms).toContain(mission.objective!.name);
    }
    const { client: _nobody, objective: _nothing, ...generic } = bring!;
    expect(clientTerms(generic, ctx)).toBeNull();
  });

  it("pays and takes the thing from whoever has it, once it is brought", () => {
    const model = clientModel(record({ missionId: bring!.id, objectiveMet: true, broughtBy: "a" }), ctx)!;
    expect(model).toMatchObject({ villagerId: bring!.client, isServed: true, takes: { broughtBy: "a" } });
  });

  it("says nothing of pay for a relic, which they come for to take home, and take when it is brought", () => {
    const [brought, left] = [true, false].map((objectiveMet) => clientModel(record({ missionId: relic.id, objectiveMet, ...(objectiveMet ? { broughtBy: "a" } : {}) }), ctx)!);
    const { propId } = relic.objective as { propId: string };
    expect(brought).toMatchObject({ villagerId: relic.client, isServed: true, takes: { propId, broughtBy: "a" } });
    expect(left).toMatchObject({ isServed: false, takes: null });
    for (const words of [clientTerms(relic, ctx)!, brought!.waits, brought!.verdict, left!.verdict]) expect(words).not.toMatch(/pay/i);
  });

  it("pays for a death, and takes nothing", () => {
    expect(clientModel(record({ missionId: kill!.id, objectiveMet: true }), ctx)).toMatchObject({ isServed: true, takes: null });
  });

  it("takes nobody into their arms who was brought home on their own feet", () => {
    const rescue = ctx.theme.missions.find((mission) => mission.rescue)!;
    expect(clientModel(record({ missionId: rescue.id, objectiveMet: true, broughtBy: "a" }), ctx)).toMatchObject({ villagerId: rescue.client, isServed: true, takes: null });
  });

  it("pays nothing for a battle won without it, or lost", () => {
    for (const mission of [bring!, kill!]) {
      for (const more of [{ objectiveMet: false }, { outcome: "lost" as const, objectiveMet: false }, { outcome: "lost" as const }]) {
        expect(clientModel(record({ missionId: mission.id, ...more }), ctx)).toMatchObject({ isServed: false, takes: null });
      }
    }
  });

  it("paid for every victory saved before missions were about anything", () => {
    expect(clientModel(record({ missionId: bring!.id }), ctx)).toMatchObject({ isServed: true, takes: { broughtBy: null } });
  });

  it("is nobody after a battle that no mission sent the band to", () => {
    expect(clientModel(record({}), ctx)).toBeNull();
    expect(clientModel(record({ missionId: "gone" }), ctx)).toBeNull();
  });
});

/** How this is told of after a battle, one of a mission's or of none. */
const told = (line: LootLine, mission?: { readonly id: string }) => lootOf(record({ loot: [line], ...(mission && { missionId: mission.id, objectiveMet: true }) }), ctx)[0]!;

describe("a line of loot", () => {
  it("says who carried it out, and whether in both arms", () => {
    expect(told({ lootId: "painting", amount: 1, funds: 120, by: "a" })).toMatchObject({ by: "a", inBothArms: true, isPay: false, isCoin: false, funds: 120 });
    expect(told({ lootId: "silver-chalice", amount: 1, funds: 45, by: "a" })).toMatchObject({ by: "a", inBothArms: false });
  });

  it("names a chest somebody carried out by what is seen of it, but coin that was paid as coin", () => {
    const [carried, paid] = [{ by: "a" }, { reward: true }].map((more) => told({ lootId: "mammons-gold", amount: 60, funds: 60, ...more }));
    expect(carried!.name).not.toBe(paid!.name);
    expect([carried!.isCoin, paid!.isCoin, paid!.isPay]).toEqual([true, true, true]);
  });

  it("tells a relic that the client takes home from what a mission pays", () => {
    const { lootId } = relic.reward[0]!;
    const won = { lootId, amount: 1, funds: 0, reward: true };
    const { name } = clientModel(record({ missionId: relic.id }), ctx)!;
    expect(told(won, relic)).toMatchObject({ isPay: true, isTakenHome: true });
    expect(told(won, relic).detail).toContain(name);
    expect(told(won).isTakenHome).toBe(false);
    expect(told({ ...won, lootId: "gilded-lead-cloak" }, relic).isTakenHome).toBe(false);
  });

  it("belongs to nobody where whoever carried it isn't there any more", () => {
    expect(told({ lootId: "painting", amount: 1, funds: 120, by: "gone" })).toMatchObject({ by: null, inBothArms: false });
  });
});

describe("what a battle brought, in one line", () => {
  const line = (loot: readonly LootLine[], funds: number) => broughtHome(lootOf(record({ loot }), ctx), funds, ctx);
  const [painting, chalice, candlestick] = [["painting", 1], ["silver-chalice", 2], ["brass-candlestick", 1]].map(([lootId, amount]) => ({ lootId: lootId as string, amount: amount as number, funds: 40, by: "a" }));
  const gold = { lootId: "mammons-gold", amount: 60, funds: 60 };

  it("is no line where there is nothing", () => {
    expect(line([], 0)).toBeNull();
  });

  it("names the things, how many there are of each, and all the gold they came to", () => {
    const names = [painting!, chalice!].map((one) => told(one).name);
    const text = line([painting!, chalice!], 120)!;
    for (const name of names) expect(text).toContain(name);
    expect(text).toContain(`${names[1]!} ×2`);
    expect(text).toContain("120 gold");
  });

  it("counts them where they are of too many kinds to be named", () => {
    const text = line([painting!, chalice!, candlestick!, { ...gold, by: "a" }], 200)!;
    expect(text).toContain("5 things");
    expect(text).not.toContain(told(painting!).name);
  });

  it("is the gold alone where only coin was paid, and the things alone where they are worth none", () => {
    expect(line([{ ...gold, reward: true }], 60)).not.toContain(told({ ...gold, reward: true }).name);
    expect(line([{ ...gold, reward: true }], 60)).toContain("60 gold");
    expect(line([{ lootId: "gilded-lead-cloak", amount: 1, funds: 0 }], 0)).not.toMatch(/\d/);
  });
});

describe("a relic won in a battle", () => {
  it("is taken home by whoever wanted it, once it is brought", () => {
    expect(relicHome(record({ missionId: relic.id, objectiveMet: true, broughtBy: "a" }), ctx)).toEqual({ lootId: relicWonBy(relic, ctx.theme.loot)!.id, bearerId: relic.client });
  });

  it("is none where it was left behind, nor in any other battle", () => {
    expect(relicHome(record({ missionId: relic.id, objectiveMet: false }), ctx)).toBeNull();
    for (const mission of [bring!, kill!]) expect(relicHome(record({ missionId: mission.id, objectiveMet: true }), ctx)).toBeNull();
    expect(relicHome(record({}), ctx)).toBeNull();
  });
});
