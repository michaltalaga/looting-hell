import { describe, expect, it } from "vitest";
import { clientModel, clientTerms, relicHome } from "../../../src/application/presenters/clientModel";
import { lootLine } from "../../../src/application/presenters/lootLine";
import type { AftermathRecord } from "../../../src/domain/model/aftermath";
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

describe("a line of loot", () => {
  it("says who carried it out, and whether in both arms", () => {
    expect(lootLine({ lootId: "painting", amount: 1, funds: 120, by: "a" }, { fighters: [FIGHTER] } as Pick<AftermathRecord, "fighters">, null, ctx)).toMatchObject({ by: "a", inBothArms: true, isPay: false, isCoin: false, funds: 120 });
    expect(lootLine({ lootId: "silver-chalice", amount: 1, funds: 45, by: "a" }, { fighters: [FIGHTER] } as Pick<AftermathRecord, "fighters">, null, ctx)).toMatchObject({ by: "a", inBothArms: false });
  });

  it("names a chest somebody carried out by what is seen of it, but coin that was paid as coin", () => {
    const fighters = { fighters: [FIGHTER] } as Pick<AftermathRecord, "fighters">;
    const [carried, paid] = [{ by: "a" }, { reward: true }].map((more) => lootLine({ lootId: "mammons-gold", amount: 60, funds: 60, ...more }, fighters, null, ctx));
    expect(carried!.name).not.toBe(paid!.name);
    expect([carried!.isCoin, paid!.isCoin, paid!.isPay]).toEqual([true, true, true]);
  });

  it("tells a relic that the client takes home from what a mission pays into the chest", () => {
    const { lootId } = relic.reward[0]!;
    const told = (name: string | null, id: string) => lootLine({ lootId: id, amount: 1, funds: 0, reward: true }, { fighters: [FIGHTER] } as Pick<AftermathRecord, "fighters">, name === null ? null : { name }, ctx);
    expect(told("Sister Odilia", lootId)).toMatchObject({ isPay: true, isTakenHome: true });
    expect(told("Sister Odilia", lootId).detail).toContain("Sister Odilia");
    expect(told(null, lootId).isTakenHome).toBe(false);
    expect(told("Sister Odilia", "gilded-lead-cloak").isTakenHome).toBe(false);
  });

  it("belongs to nobody where whoever carried it isn't there any more", () => {
    expect(lootLine({ lootId: "painting", amount: 1, funds: 120, by: "gone" }, { fighters: [FIGHTER] } as Pick<AftermathRecord, "fighters">, null, ctx)).toMatchObject({ by: null, inBothArms: false });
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
