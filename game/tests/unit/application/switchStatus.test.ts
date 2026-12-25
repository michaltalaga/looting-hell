import { describe, expect, it } from "vitest";
import { fighterStatuses } from "../../../src/application/debug/fighterStatuses";
import { campModel } from "../../../src/application/view/campModel";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { attempt, context, fighterNamed, inPhase, newCampaign, refusalOf, run, updateFighter } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const { id: fighterId, stats } = fighterNamed(camp, "Neel Ladle");
const leader = fighterNamed(camp, "Mother Geertruy");
const switched = (state: CampaignState, statusId: string, id = fighterId) => run(state, { type: "switchStatus", fighterId: id, statusId }, ctx);
const neel = (state: CampaignState) => fighterNamed(state, "Neel Ladle");
const statuses = fighterStatuses(ctx.ruleset);

describe("switching a fighter's status", () => {
  it("lays them up with a wound for as long as it takes to mend, one wound at a time, and takes it away again", () => {
    const skull = switched(camp, "cracked-skull");
    expect(neel(skull).condition).toEqual({ kind: "recovering", injuryId: "cracked-skull", battlesToMiss: 3 });
    const deep = switched(skull, "deep-wounds");
    expect(neel(deep).condition).toEqual({ kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 2 });
    expect(neel(switched(deep, "deep-wounds"))).toEqual(neel(camp));
    expect(deep.funds).toBe(camp.funds);
  });

  it("marks them for good, at the cost of the number the wound takes from, which comes back with the mark gone", () => {
    const scarred = switched(switched(camp, "lost-eye"), "smashed-leg");
    expect(neel(scarred).lastingInjuries).toEqual(["lost-eye", "smashed-leg"]);
    expect(neel(scarred).stats).toEqual({ ...stats, toughness: stats["toughness"]! - 1, move: stats["move"]! - 1 });
    const legOnly = switched(scarred, "lost-eye");
    expect(neel(legOnly).lastingInjuries).toEqual(["smashed-leg"]);
    expect(neel(legOnly).stats).toEqual({ ...stats, move: stats["move"]! - 1 });
  });

  it("takes away one mark of a fighter who has it twice", () => {
    const twice = updateFighter(camp, fighterId, { lastingInjuries: ["lost-eye", "mangled-hand", "lost-eye"] });
    expect(neel(switched(twice, "lost-eye")).lastingInjuries).toEqual(["mangled-hand", "lost-eye"]);
  });

  it("leaves them unpaid for a mission, and pays them up", () => {
    const owed = switched(camp, "owed-wages");
    expect(neel(owed).owed).toBeGreaterThan(0);
    expect(neel(switched(owed, "owed-wages")).owed).toBeUndefined();
    expect(refusalOf(attempt(camp, { type: "switchStatus", fighterId: leader.id, statusId: "owed-wages" }, ctx)).code).toBe("takesNoWage");
  });

  it("kills them, and a band that loses its leader so goes on under another", () => {
    const outcome = attempt(camp, { type: "switchStatus", fighterId, statusId: "dead" }, ctx);
    if (!outcome.ok) throw new Error("refused");
    expect(outcome.events).toEqual([{ type: "fighterDied", fighterId }]);
    expect(outcome.state.warband.fighters.map(({ id }) => id)).not.toContain(fighterId);
    const orphaned = switched(camp, "dead", leader.id);
    expect(orphaned.warband.fighters.filter(({ leadsAs }) => leadsAs === leader.recruitId)).toHaveLength(1);
    const nobody = orphaned.warband.fighters.reduce((state, { id }) => switched(state, "dead", id), orphaned);
    expect(nobody.warband.fighters).toEqual([]);
  });

  it("refuses anywhere but in camp, a fighter who isn't there and a status there isn't", () => {
    expect(refusalOf(attempt(inPhase(camp, "muster"), { type: "switchStatus", fighterId, statusId: "dead" }, ctx)).code).toBe("wrongPhase");
    expect(refusalOf(attempt(camp, { type: "switchStatus", fighterId: "ghost", statusId: "dead" }, ctx)).code).toBe("unknownFighter");
    expect(refusalOf(attempt(camp, { type: "switchStatus", fighterId, statusId: "in-love" }, ctx)).code).toBe("unknownStatus");
  });
});

describe("the statuses on a fighter's card", () => {
  const offered = (state: CampaignState, id = fighterId) => campModel(state, ctx, statuses).roster.find((row) => row.fighterId === id)?.statuses ?? [];

  it("are offered only when given, every injury with a consequence among them", () => {
    expect(campModel(camp, ctx).roster.every((row) => row.statuses.length === 0)).toBe(true);
    const ids = offered(camp).map(({ intent }) => intent.type === "switchStatus" && intent.statusId);
    const injuries = ctx.ruleset.injuries.filter(({ outcome }) => outcome.kind !== "recovered").map(({ id }) => id);
    expect(new Set(ids)).toEqual(new Set([...injuries, "owed-wages"]));
    expect(ids).toHaveLength(injuries.length + 1);
  });

  it("are lit where the fighter has them, and say why one can't be had", () => {
    const lit = (state: CampaignState) => offered(state).filter(({ isOn }) => isOn).map(({ label }) => label);
    expect(lit(camp)).toEqual([]);
    expect(lit(["battered", "mangled-hand", "owed-wages"].reduce((state, id) => switched(state, id), camp))).toEqual(["Battered and bruised", "Mangled hand", "Owed wages"]);
    expect(offered(camp).every(({ enabled }) => enabled)).toBe(true);
    const unpaid = offered(camp, leader.id).filter(({ enabled }) => !enabled);
    expect(unpaid).toHaveLength(1);
    expect(unpaid[0]?.reason).not.toBeNull();
  });
});
