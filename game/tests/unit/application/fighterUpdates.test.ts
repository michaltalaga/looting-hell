import { describe, expect, it } from "vitest";
import { fighterUpdates } from "../../../src/application/fighterUpdates";
import type { CampaignContext } from "../../../src/application/campaignContext";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { RecruitType } from "../../../src/domain/model/warband";
import { TOUGHNESS } from "../../../src/rules/standard/stats";
import { attempt, context, fighterNamed, newCampaign, run, updateFighter } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const mayken = fighterNamed(camp, "Fat Mayken");
const matriarch = fighterNamed(camp, "Mother Geertruy");
const toughness = mayken.stats["toughness"] ?? 0;

/** The game after one fighter type was changed in the editor. */
function changed(recruitId: string, change: (type: RecruitType) => Partial<RecruitType>): CampaignContext {
  const warbandTypes = ctx.theme.warbandTypes.map((type) => ({ ...type, recruits: type.recruits.map((recruit) => (recruit.id === recruitId ? { ...recruit, ...change(recruit) } : recruit)) }));
  return { ...ctx, theme: { ...ctx.theme, warbandTypes } };
}
const tougher = changed(mayken.recruitId, ({ stats }) => ({ stats: { ...stats, toughness: toughness + 1 }, equipment: ["cleaver"] }));
const updated = (state: CampaignState, within: CampaignContext) => fighterNamed(run(state, { type: "updateFighters" }, within), "Fat Mayken");
const { gains: _unknown, ...saved } = mayken;
/** Mayken as a game saved them before gains were noted. */
const older = (change: Partial<typeof mayken>): CampaignState => ({ ...camp, warband: { ...camp.warband, fighters: camp.warband.fighters.map((fighter) => (fighter.id === mayken.id ? { ...saved, ...change } : fighter)) } });

describe("fighters whose type was changed", () => {
  it("have nothing to change in a band that is up to date, levels, wounds and all", () => {
    const grown = updateFighter(camp, mayken.id, { advances: 1, gains: { toughness: 1 }, stats: { ...mayken.stats, toughness: toughness + 1 } });
    expect(fighterUpdates(camp, ctx)).toEqual([]);
    expect(fighterUpdates(grown, ctx)).toEqual([]);
    expect(attempt(camp, { type: "updateFighters" }, ctx)).toEqual({ ok: true, state: camp, events: [] });
  });

  it("take the type's new numbers and gear, and keep everything that is their own", () => {
    const hurt = updateFighter(camp, mayken.id, { experience: 4, condition: { kind: "recovering", injuryId: "cracked-skull", battlesToMiss: 2 }, owed: 3 });
    expect(updated(hurt, tougher)).toEqual({ ...fighterNamed(hurt, "Fat Mayken"), stats: { ...mayken.stats, toughness: toughness + 1 }, equipment: ["cleaver"] });
    expect(fighterUpdates(hurt, tougher).map(({ fighterId }) => fighterId)).toEqual([mayken.id]);
  });

  it("keep what they gained and lost on top of the new numbers, within a stat's limits", () => {
    const grown = updateFighter(camp, mayken.id, { advances: 2, gains: { toughness: 2, wounds: -1 }, stats: { ...mayken.stats, toughness: toughness + 2, wounds: (mayken.stats["wounds"] ?? 0) - 1 } });
    expect(updated(grown, tougher).stats).toEqual({ ...mayken.stats, toughness: toughness + 3, wounds: (mayken.stats["wounds"] ?? 0) - 1 });
    const giant = changed(mayken.recruitId, ({ stats }) => ({ stats: { ...stats, toughness: TOUGHNESS.max } }));
    expect(updated(grown, giant).stats["toughness"]).toBe(TOUGHNESS.max);
  });

  it("have their gains worked out from an older save, which didn't note them", () => {
    expect(updated(older({}), tougher)).toMatchObject({ gains: {}, stats: { toughness: toughness + 1 } });
    const veteran = older({ advances: 1, stats: { ...mayken.stats, toughness: toughness + 1 } });
    const noted = updated(veteran, ctx);
    expect(noted.gains).toEqual({ toughness: 1 });
    expect(noted.stats).toEqual({ ...mayken.stats, toughness: toughness + 1 });
  });

  it("keep a dead leader's abilities beside their type's own when they lead in their place", () => {
    const heir = updateFighter(camp, mayken.id, { leadsAs: matriarch.recruitId, abilities: [...mayken.abilities, ...matriarch.abilities] });
    const trained = changed(mayken.recruitId, () => ({ abilities: [{ id: "riot" }] }));
    expect(updated(heir, trained).abilities.map(({ id }) => id)).toEqual(["riot", ...matriarch.abilities.map(({ id }) => id).filter((id) => id !== "riot")]);
  });

  it("are left as they are once their type is gone", () => {
    expect(fighterUpdates(updateFighter(camp, mayken.id, { recruitId: "ghost", equipment: ["old-spoon"] }), tougher)).toEqual([]);
  });
});
