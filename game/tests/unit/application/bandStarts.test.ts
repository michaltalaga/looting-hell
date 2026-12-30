import { describe, expect, it } from "vitest";
import { createCampaign } from "../../../src/application/newCampaign";
import { openingFight } from "../../../src/application/queries";
import { findRecruit, leads } from "../../../src/domain/model/warband";
import { EXPERIENCED_BAND, GATE_FIRST, LEADER_ONLY, READY_BAND } from "../../../src/rules/starts/bandStarts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { MAD_MEGS_MOB } from "../../../src/themes/lootingHell/madMegsMob";
import { attempt, context } from "../support/fixtures";

describe.each(LOOTING_HELL.warbandTypes.map((type) => [type.name, type] as const))("how %s may start", (_name, type) => {
  it("with its leader alone, and as much gold more as the rest would have cost", () => {
    const ctx = context();
    const ready = createCampaign(ctx, type.id, READY_BAND);
    const alone = createCampaign(ctx, type.id, LEADER_ONLY);
    expect(alone.warband.fighters.length).toBeGreaterThan(0);
    expect(alone.warband.fighters.every((fighter) => leads(type, fighter))).toBe(true);
    const missing = ready.warband.fighters.filter((fighter) => !leads(type, fighter));
    const theirPrice = missing.reduce((sum, { recruitId }) => sum + (findRecruit(type, recruitId)?.cost ?? Number.NaN), 0);
    expect(theirPrice).toBeGreaterThan(0);
    expect(alone.funds - theirPrice).toBe(ready.funds);
    expect(alone.ledger.opening).toBe(alone.funds);
  });

  it("with the fight for the gate of Hell, everybody a ready band has in it, or in camp at once", () => {
    const ctx = context();
    const [first, ready] = [createCampaign(ctx, type.id, GATE_FIRST), createCampaign(ctx, type.id, READY_BAND)];
    expect(openingFight(ctx, first)).toBe(ctx.theme.opening);
    expect(openingFight(ctx, ready)).toBeNull();
    expect(ready.phase).toBe("camp");
    expect(first.musterSelection).toHaveLength(ready.warband.fighters.length);
    expect([first.warband.fighters.map(({ name }) => name), first.funds]).toEqual([ready.warband.fighters.map(({ name }) => name), ready.funds]);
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

it("Mad Meg's mob starts with Mad Meg, who leads it, and two people the camp can't hire another of", () => {
  const ctx = context();
  const { warband } = createCampaign(ctx, MAD_MEGS_MOB.id, READY_BAND);
  const [meg, ...others] = warband.fighters;
  expect(meg && leads(MAD_MEGS_MOB, meg)).toBe(true);
  expect(others).toHaveLength(2);
  for (const { recruitId } of others) expect(leads(MAD_MEGS_MOB, { recruitId })).toBe(false);
  for (const { recruitId } of warband.fighters) expect(attempt(createCampaign(ctx, MAD_MEGS_MOB.id, READY_BAND), { type: "hire", recruitId }, ctx).ok).toBe(false);
});

it("a band nobody leads starts with the first of its fighters", () => {
  const [type, ...others] = LOOTING_HELL.warbandTypes;
  const leaderless = { ...type!, recruits: type!.recruits.map((recruit) => ({ ...recruit, leads: false })) };
  const alone = createCampaign(context({ ...LOOTING_HELL, warbandTypes: [leaderless, ...others] }), leaderless.id, LEADER_ONLY);
  expect(alone.warband.fighters.map((fighter) => fighter.name)).toEqual([leaderless.startingRoster[0]?.name]);
});

it("a theme with no fight of the kind has every band start in camp", () => {
  const { opening: _none, ...theme } = LOOTING_HELL;
  expect(createCampaign(context(theme), theme.warbandTypes[0]!.id, GATE_FIRST).phase).toBe("camp");
});
