import { describe, expect, it } from "vitest";
import { drolleriesNow } from "../../../src/application/drolleries/drolleries";
import { customsModel } from "../../../src/application/presenters/customsModel";
import { customsProblems } from "../../../src/application/customsCheck";
import type { AftermathRecord } from "../../../src/domain/model/aftermath";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { context, newCampaign, run } from "../support/fixtures";

const ctx = context();
const { customs, clients, drolleries } = ctx.theme;
if (!customs) throw new Error("Hell has no customs");
const camp = newCampaign(ctx);
const FIGHTER = { fighterId: "a", name: "Old Trui", takenOutBy: null, injuryId: null, died: false, experienceGained: 1, advances: [] };
const LARGE = { lootId: "painting", amount: 1, funds: 120, by: "a" };
const last = (more: Partial<AftermathRecord>): AftermathRecord => ({ reportId: "r", opponentName: "the guards", outcome: "won", rounds: 3, locationTag: null, fighters: [FIGHTER], loot: [], fundsGained: 0, underdog: null, ...more }) as AftermathRecord;
const home = (more: Partial<AftermathRecord>): CampaignState => ({ ...camp, lastAftermath: last(more) });
const byChance = (state: CampaignState): CampaignState => ({ ...state, drolleries: { byChance: { [customs.drollery]: 1 }, switchedOn: [] } });
const byHand = (state: CampaignState) => run(state, { type: "setMilestones", milestoneIds: [`drollery ${customs.drollery}`] }, ctx);
const isThere = (state: CampaignState) => drolleriesNow(state, ctx).includes(customs.drollery);

describe("Hell's customs", () => {
  it("ask a band that comes home with something large, whoever wants that, and stamp the same whatever it is", () => {
    const bring = ctx.theme.missions.find(({ objective }) => objective?.type === "bring")!;
    const asked = [last({ loot: [LARGE] }), last({ missionId: bring.id, objectiveMet: true, broughtBy: "a" })].map((lastAftermath) => customsModel(byChance({ ...camp, lastAftermath }), ctx));
    expect(asked[0]).toMatchObject({ villagerId: customs.officer, asks: customs.asks });
    expect(asked[0]!.waits).not.toBe(asked[0]!.verdict);
    expect(asked[1]).toEqual(asked[0]);
  });

  it("aren't there for what goes in a pack, for pay, or before there was any battle, not even for an admin", () => {
    for (const state of [camp, home({}), home({ loot: [{ lootId: "silver-chalice", amount: 1, funds: 45, by: "a" }] }), home({ loot: [{ lootId: "mammons-gold", amount: 60, funds: 60, reward: true }] })]) {
      expect(customsModel(byChance(state), ctx)).toBeNull();
      expect(isThere(byHand(state))).toBe(false);
    }
  });

  it("don't turn up by chance once somebody has died, but do where an admin has them", () => {
    const mourned = home({ loot: [LARGE], fighters: [{ ...FIGHTER, died: true }] });
    expect(customsModel(byChance(mourned), ctx)).toBeNull();
    expect(customsModel(byHand(mourned), ctx)).not.toBeNull();
  });

  it("are sure to have somebody at the desk and a chance to turn up", () => {
    expect(customsProblems(ctx.theme)).toEqual([]);
    expect(customsProblems({ customs, clients: [], drolleries: drolleries ?? [] })).toHaveLength(1);
    expect(customsProblems({ customs, clients: clients ?? [], drolleries: [] })).toHaveLength(1);
    expect(customsProblems({})).toEqual([]);
  });
});
