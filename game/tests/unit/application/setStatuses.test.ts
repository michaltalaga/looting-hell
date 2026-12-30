import { describe, expect, it } from "vitest";
import { fighterStatuses } from "../../../src/application/debug/fighterStatuses";
import { campModel } from "../../../src/application/presenters/campModel";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { findDead } from "../../../src/domain/model/warband";
import { attempt, context, fighterNamed, inPhase, newCampaign, refusalOf, run, updateFighter } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const neelToStart = fighterNamed(camp, "Neel Ladle");
const { id: fighterId, stats } = neelToStart;
const leader = fighterNamed(camp, "Mother Geertruy");
const set = (state: CampaignState, statusIds: readonly string[], id = fighterId) => run(state, { type: "setStatuses", fighterId: id, statusIds }, ctx);
const refusal = (state: CampaignState, statusIds: readonly string[], id = fighterId) => refusalOf(attempt(state, { type: "setStatuses", fighterId: id, statusIds }, ctx)).code;
const eventsOf = (state: CampaignState, statusIds: readonly string[], id = fighterId) => {
  const outcome = attempt(state, { type: "setStatuses", fighterId: id, statusIds }, ctx);
  return outcome.ok ? outcome.events.map(({ type }) => type) : expect.fail("refused");
};
const neel = (state: CampaignState) => fighterNamed(state, "Neel Ladle");
const statuses = fighterStatuses(ctx);
const leading = ({ warband }: CampaignState) => warband.fighters.filter(({ recruitId, leadsAs }) => leadsAs !== undefined || recruitId === leader.recruitId).map(({ id }) => id);

describe("setting a fighter's statuses", () => {
  it("lays them up with a wound for as long as it takes to mend, one wound at a time, and gets them up again", () => {
    const skull = set(camp, ["cracked-skull"]);
    expect(neel(skull).condition).toEqual({ kind: "recovering", injuryId: "cracked-skull", battlesToMiss: 3 });
    const deep = set(skull, ["deep-wounds"]);
    expect(neel(deep).condition).toEqual({ kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 2 });
    expect(eventsOf(skull, ["deep-wounds"])).toEqual(["fighterWounded"]);
    expect(neel(set(deep, []))).toEqual(neelToStart);
    expect(deep.funds).toBe(camp.funds);
  });

  it("marks them for good, at the cost of the number the wound takes from, which comes back with the mark gone", () => {
    const scarred = set(camp, ["lost-eye", "smashed-leg"]);
    expect(neel(scarred).lastingInjuries).toEqual(expect.arrayContaining(["lost-eye", "smashed-leg"]));
    expect(neel(scarred).stats).toEqual({ ...stats, shoot: stats["shoot"]! - 1, move: stats["move"]! - 0.5 });
    const legOnly = set(scarred, ["smashed-leg"]);
    expect(neel(legOnly).lastingInjuries).toEqual(["smashed-leg"]);
    expect(neel(legOnly).stats).toEqual({ ...stats, move: stats["move"]! - 0.5 });
  });

  it("changes nothing they have already, and takes away a mark they have twice", () => {
    const twice = updateFighter(camp, fighterId, { lastingInjuries: ["lost-eye", "mangled-hand", "lost-eye"] });
    expect(eventsOf(twice, ["lost-eye", "mangled-hand"])).toEqual([]);
    expect(neel(set(twice, ["mangled-hand"])).lastingInjuries).toEqual(["mangled-hand"]);
  });

  it("leaves them unpaid for a mission, and pays them up, but never one who takes no wage", () => {
    const owed = set(camp, ["owed-wages"]);
    expect(neel(owed).owed).toBeGreaterThan(0);
    expect(neel(set(owed, [])).owed).toBeUndefined();
    expect(refusal(camp, ["owed-wages"], leader.id)).toBe("takesNoWage");
  });

  it("kills them, wounds and all, and has the band remember them as they were", () => {
    const dead = set(camp, ["lost-eye", "dead"]);
    expect(dead.warband.fighters.map(({ id }) => id)).not.toContain(fighterId);
    expect(findDead(dead.warband, fighterId)).toMatchObject({ name: "Neel Ladle", experience: neelToStart.experience, lastingInjuries: ["lost-eye"] });
  });

  it("brings one of the dead back as they were, and lets nothing else befall them till then", () => {
    const dead = set(camp, ["lost-eye", "dead"]);
    expect(refusal(dead, ["lost-eye", "cracked-skull", "dead"])).toBe("fighterDead");
    const back = set(dead, ["lost-eye"]);
    expect(neel(back)).toEqual(neel(set(camp, ["lost-eye"])));
    expect(back.warband.dead).toEqual([]);
    expect(neel(set(dead, ["cracked-skull"]))).toMatchObject({ lastingInjuries: [], condition: { kind: "recovering" } });
  });

  it("puts another at the head of a band whose leader dies, who steps down once the leader is back", () => {
    const orphaned = set(camp, ["dead"], leader.id);
    const [heir, ...rivals] = leading(orphaned);
    expect(heir).not.toBe(leader.id);
    expect(rivals).toEqual([]);
    const back = set(orphaned, [], leader.id);
    expect(leading(back)).toEqual([leader.id]);
    expect(back.warband.fighters.find(({ id }) => id === heir)).toEqual(camp.warband.fighters.find(({ id }) => id === heir));
  });

  it("leaves a band with nobody when all are dead, and one brought back leads it", () => {
    const nobody = camp.warband.fighters.reduce((state, { id }) => set(state, ["dead"], id), camp);
    expect(nobody.warband.fighters).toEqual([]);
    expect(nobody.warband.dead).toHaveLength(camp.warband.fighters.length);
    expect(leading(set(nobody, []))).toEqual([fighterId]);
  });

  it("refuses anywhere but in camp, a fighter who isn't there and a status there isn't", () => {
    expect(refusal(inPhase(camp, "muster"), ["dead"])).toBe("wrongPhase");
    expect(refusal(camp, ["dead"], "ghost")).toBe("unknownFighter");
    expect(refusal(camp, ["in-love"])).toBe("unknownStatus");
  });
});

describe("the statuses on a fighter's card", () => {
  const rows = (state: CampaignState) => {
    const { roster, dead } = campModel(state, ctx, { statuses });
    return [...roster, ...dead];
  };
  const offered = (state: CampaignState, id = fighterId) => rows(state).find((row) => row.fighterId === id)?.statuses ?? [];

  it("are offered only when given, every injury with a consequence among them, each saying what comes of it", () => {
    expect(campModel(camp, ctx).roster.every((row) => row.statuses.length === 0)).toBe(true);
    const ids = offered(camp).map(({ id }) => id);
    const injuries = ctx.ruleset.injuries.filter(({ outcome }) => outcome.kind !== "recovered").map(({ id }) => id);
    expect(new Set(ids)).toEqual(new Set([...injuries, "owed-wages", "left-in-hell"]));
    expect(ids).toHaveLength(injuries.length + 2);
    expect(offered(camp).every(({ outcome }) => outcome.length > 0)).toBe(true);
  });

  it("are lit where the fighter has them, and say why one can't be had", () => {
    const lit = (state: CampaignState) => offered(state).filter(({ isOn }) => isOn).map(({ id }) => id);
    expect(lit(camp)).toEqual([]);
    expect(lit(set(camp, ["battered", "mangled-hand", "owed-wages"]))).toEqual(["battered", "mangled-hand", "owed-wages"]);
    expect(offered(camp).every(({ enabled }) => enabled)).toBe(true);
    const unpaid = offered(camp, leader.id).filter(({ enabled }) => !enabled);
    expect(unpaid.map(({ id }) => id)).toEqual(["owed-wages"]);
    expect(unpaid[0]?.reason).not.toBeNull();
  });

  it("are offered for the dead too, of which only death can be taken away", () => {
    const dead = set(camp, ["mangled-hand", "dead"]);
    expect(offered(dead).filter(({ isOn }) => isOn).map(({ id }) => id)).toEqual(["mangled-hand", "dead"]);
    expect(offered(dead).filter(({ enabled }) => enabled).map(({ id }) => id)).toEqual(["dead"]);
  });
});

describe("the dead on their cards", () => {
  it("are told from the living, and can be neither healed nor paid", () => {
    const { roster, dead } = campModel(set(camp, ["cracked-skull", "owed-wages", "dead"]), ctx, { statuses });
    expect(roster.some((row) => row.fighterId === fighterId || row.dead)).toBe(false);
    expect(dead).toHaveLength(1);
    expect(dead[0]).toMatchObject({ fighterId, dead: true, owed: false, action: null });
  });

  it("are shown as if what had yet to mend had mended, still with what stayed with them for good", () => {
    const hurt = set(camp, ["cracked-skull", "lost-eye"]);
    const [living] = campModel(hurt, ctx).roster.filter((row) => row.fighterId === fighterId);
    expect(living).toMatchObject({ recovering: true, lastingInjuries: ["lost-eye"] });
    expect(living?.wounds).toHaveLength(2);
    const [dead] = campModel(set(hurt, ["cracked-skull", "lost-eye", "dead"]), ctx, { statuses }).dead;
    expect(dead).toMatchObject({ recovering: false, lastingInjuries: ["lost-eye"], facts: null });
    expect(dead?.wounds).toHaveLength(1);
    // Brought back, they would still have to get over it.
    expect(dead?.statuses.filter(({ isOn }) => isOn).map(({ id }) => id)).toEqual(expect.arrayContaining(["cracked-skull", "lost-eye", "dead"]));
  });
});
