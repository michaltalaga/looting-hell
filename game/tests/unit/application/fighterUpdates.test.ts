import { describe, expect, it } from "vitest";
import type { StateEvent } from "../../../src/domain/events";
import { applyEvents } from "../../../src/domain/applyEvent";
import { fighterUpdates } from "../../../src/application/fighterUpdates";
import type { CampaignContext } from "../../../src/application/campaignContext";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { RecruitType } from "../../../src/domain/model/warband";
import { ADVANCE_THRESHOLDS } from "../../../src/rules/standard/advancement";
import { ORDINARY_HUMAN, TOUGHNESS } from "../../../src/rules/standard/stats";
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
const { gains: _unknown, grownBy: _before, ...saved } = mayken;
/** Mayken as a game saved them by the rules there were before, which noted neither gains nor which rules they were. */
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

  it("grow anew from what they have learnt where they grew by other rules, their type's new numbers under it", () => {
    const veteran = older({ experience: 1000, advances: 10, stats: { move: 14, toughness: 9, wounds: 20, size: 3 } });
    const [event, ...others] = fighterUpdates(veteran, ctx);
    expect(others).toEqual([]);
    expect(event).toMatchObject({ fighterId: mayken.id, advances: ADVANCE_THRESHOLDS.length, grownBy: ctx.ruleset.advancement.id });
    const now = updated(veteran, ctx);
    expect(now).toMatchObject({ name: "Fat Mayken", experience: 1000, advances: ADVANCE_THRESHOLDS.length });
    expect(Object.keys(now.stats)).toEqual(Object.keys(mayken.stats));
    for (const [id, value] of Object.entries(mayken.stats)) expect(now.stats[id], id).toBe(value + (now.gains?.[id] ?? 0));
    expect(Object.values(now.gains ?? {}).every((gained) => gained > 0)).toBe(true);
    // From then on they are left alone, so their levels aren't rolled again.
    expect(fighterUpdates(run(veteran, { type: "updateFighters" }, ctx), ctx)).toEqual([]);
  });

  it("have no level by the new rules without what it takes, and keep what their wounds cost them, by the new numbers", () => {
    const hurt = older({ experience: 3, advances: 2, lastingInjuries: ["lost-eye", "smashed-leg"], condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 }, owed: 5 });
    const now = updated(hurt, ctx);
    expect(now).toMatchObject({ experience: 3, advances: 0, gains: { shoot: -1, move: -0.5 }, lastingInjuries: ["lost-eye", "smashed-leg"], owed: 5 });
    expect(now.condition).toEqual({ kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 });
    expect(now.stats).toEqual({ ...mayken.stats, shoot: mayken.stats["shoot"]! - 1, move: mayken.stats["move"]! - 0.5 });
  });

  it("are given the same again as a game is gone back in, as what came of the dice is saved", () => {
    const veteran = older({ experience: 1000 });
    const outcome = attempt(veteran, { type: "updateFighters" }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(applyEvents(veteran, outcome.events as readonly StateEvent[])).toEqual(outcome.state);
  });

  it("are brought up to date among the dead as well, and by an ordinary human's numbers where their type is gone", () => {
    const buried = older({});
    const dead = { ...buried, warband: { ...buried.warband, fighters: [], dead: buried.warband.fighters.map((fighter) => ({ ...fighter, grownBy: "what was", recruitId: fighter.id === mayken.id ? "ghost" : fighter.recruitId })) } };
    const { dead: now = [] } = run(dead, { type: "updateFighters" }, ctx).warband;
    expect(now.every(({ grownBy }) => grownBy === ctx.ruleset.advancement.id)).toBe(true);
    expect(now.find(({ recruitId }) => recruitId === "ghost")?.stats).toEqual(ORDINARY_HUMAN);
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
