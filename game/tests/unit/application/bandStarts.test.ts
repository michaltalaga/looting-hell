import { describe, expect, it } from "vitest";
import { createCampaign } from "../../../src/application/newCampaign";
import { leads } from "../../../src/domain/model/warband";
import { EXPERIENCED_BAND, LEADER_ONLY, READY_BAND } from "../../../src/rules/starts/bandStarts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { attempt, context, run } from "../support/fixtures";

describe.each(LOOTING_HELL.warbandTypes.map((type) => [type.name, type] as const))("how %s may start", (_name, type) => {
  it("with its leader alone, and gold that recruits the rest and leaves as much as the ready band has", () => {
    const ctx = context();
    const ready = createCampaign(ctx, type.id, READY_BAND);
    const alone = createCampaign(ctx, type.id, LEADER_ONLY);
    expect(alone.warband.fighters.length).toBeGreaterThan(0);
    expect(alone.warband.fighters.every((fighter) => leads(type, fighter))).toBe(true);
    const missing = ready.warband.fighters.filter((fighter) => !leads(type, fighter));
    const recruited = missing.reduce((state, fighter) => run(state, { type: "hire", recruitId: fighter.recruitId }, ctx), alone);
    expect(recruited.funds).toBe(ready.funds);
    expect(alone.ledger.opening).toBe(alone.funds);
  });

  it("experienced: everyone in it has levels, and keeps them when the band is brought up to date with its types", () => {
    const ctx = context();
    const ready = createCampaign(ctx, type.id, READY_BAND);
    const veterans = createCampaign(ctx, type.id, EXPERIENCED_BAND);
    expect(veterans.warband.fighters.map((fighter) => fighter.name)).toEqual(ready.warband.fighters.map((fighter) => fighter.name));
    expect(veterans.funds).toBe(ready.funds);
    for (const [index, veteran] of veterans.warband.fighters.entries()) {
      expect(veteran.advances).toBeGreaterThan(0);
      expect(veteran.stats).not.toEqual(ready.warband.fighters[index]?.stats);
      expect(ctx.ruleset.advancement.levelUps(veteran, ctx.random)).toEqual([]);
    }
    const updated = attempt(veterans, { type: "updateFighters" }, ctx);
    expect(updated.ok && updated.events).toEqual([]);
  });
});

it("a band nobody leads starts with the first of its fighters", () => {
  const [type, ...others] = LOOTING_HELL.warbandTypes;
  const leaderless = { ...type!, recruits: type!.recruits.map((recruit) => ({ ...recruit, hireable: true })) };
  const alone = createCampaign(context({ ...LOOTING_HELL, warbandTypes: [leaderless, ...others] }), leaderless.id, LEADER_ONLY);
  expect(alone.warband.fighters.map((fighter) => fighter.name)).toEqual([leaderless.startingRoster[0]?.name]);
});
