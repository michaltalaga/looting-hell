import { describe, expect, it } from "vitest";
import { wagesOf } from "../../../src/application/campaignContext";
import { upkeepBill, wagesDue } from "../../../src/application/queries";
import type { AftermathRecord } from "../../../src/domain/model/aftermath";
import type { PayScale } from "../../../src/domain/rules/payScale";
import { context, mustered, newCampaign, report, run } from "../support/fixtures";

/** The same pay for everybody, and double for the mission just fought. */
const SAME_FOR_ALL: PayScale = {
  wage: () => ({ camp: 2, mission: 5 }),
  wageForMission: () => ({ camp: 4, mission: 10 }),
};

const usual = context();
const ctx = { ...usual, ruleset: { ...usual.ruleset, pay: SAME_FOR_ALL } };

describe("a ruleset that pays otherwise", () => {
  it("is what everybody's wage and the bill go by", () => {
    const camp = newCampaign(ctx);
    const { fighters, typeId } = camp.warband;
    const [sent] = fighters.map(({ id }) => id);
    expect(fighters.map(wagesOf(ctx, typeId))).toEqual(fighters.map(() => ({ camp: 2, mission: 5 })));
    expect(upkeepBill(ctx, camp, [sent!]).wages).toBe(5 + (fighters.length - 1) * 2);
  });

  it("says itself what a mission just fought is worth to those who come home, until they are paid", () => {
    const asked: AftermathRecord[] = [];
    const noting = { ...ctx, ruleset: { ...ctx.ruleset, pay: { ...SAME_FOR_ALL, wageForMission: (...[, mission]: Parameters<PayScale["wageForMission"]>) => (asked.push(mission), { camp: 4, mission: 10 }) } } };
    const going = mustered(noting);
    const fought = run(going, { type: "recordBattle", report: report(going) }, noting);
    expect(new Set(wagesDue(noting, fought, []).map(({ amount }) => amount))).toEqual(new Set([4]));
    expect(new Set(asked)).toEqual(new Set([fought.lastAftermath]));
    expect(new Set(wagesDue(noting, run(fought, { type: "enterCamp" }, noting), []).map(({ amount }) => amount))).toEqual(new Set([2]));
  });
});
