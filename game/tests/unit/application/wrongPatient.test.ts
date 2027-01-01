import { describe, expect, it } from "vitest";
import { drolleriesNow } from "../../../src/application/drolleries/drolleries";
import { MILESTONES, milestonesModel } from "../../../src/application/debug/milestones";
import { fighterStatuses } from "../../../src/application/debug/fighterStatuses";
import { aftermathModel } from "../../../src/application/presenters/aftermathModel";
import { boardModel } from "../../../src/application/presenters/boardModel";
import { campModel } from "../../../src/application/presenters/campModel";
import { clientModel } from "../../../src/application/presenters/clientModel";
import { musterModel } from "../../../src/application/presenters/musterModel";
import { missionsOffered } from "../../../src/application/queries";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { WRONG_PATIENT } from "../../../src/domain/model/mixUp";
import { swappedIn } from "../../../src/domain/model/warband";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { context, newCampaign, report, run, sendEveryone, updateFighter } from "../support/fixtures";

const ctx = context();
const MIX_UP = LOOTING_HELL.mixUp!;
const rescueIn = (state: CampaignState) => missionsOffered(ctx, state).find(({ rescue }) => rescue);
const switchedOn = run(newCampaign(ctx), { type: "setMilestones", milestoneIds: [`drollery ${WRONG_PATIENT}`] }, ctx);

/** Goes on a mission with everybody fit, has all of them but the leader fall, and wins. */
function win(state: CampaignState, missionId: string, fallen = true): CampaignState {
  const team = sendEveryone(ctx, run(state, { type: "chooseMission", missionId }, ctx));
  const [, ...others] = team.musterSelection;
  return run(team, { type: "recordBattle", report: report(team, { id: `after-${state.warband.battlesPlayed}`, takenOut: fallen ? others : [] }) }, ctx);
}

const HORNED = "cold-ovens";
const mixedUp = win(switchedOn, HORNED);
const camp = run(mixedUp, { type: "enterCamp" }, ctx);
const patient = swappedIn(camp.warband)!;

describe("a devil in the bed of one of the band", () => {
  it("comes about only where the drollery is there", () => {
    expect(patient).toBeDefined();
    expect(swappedIn(win(newCampaign(ctx), HORNED).warband)).toBeUndefined();
  });

  it("is seen as they lie on the field, under the name of whoever they are taken for", () => {
    const seen = aftermathModel(mixedUp, ctx).fallen.find(({ fighterId }) => fighterId === patient.id);
    expect(seen).toMatchObject({ name: patient.name, recruitId: patient.swappedFor, lastingInjuries: [] });
    expect(seen?.verdict).toBe(MIX_UP.ailment);
  });

  it("lies in camp under that name, as what the band believes they are, and nobody can be sent in their place", () => {
    const row = campModel(camp, ctx).roster.find(({ fighterId }) => fighterId === patient.id);
    expect(row).toMatchObject({ name: patient.name, recruitId: patient.swappedFor, typeId: patient.recruitId, recovering: true });
    expect(row?.wounds).toContain(MIX_UP.ailment.toLowerCase());
    const going = run(camp, { type: "chooseMission", missionId: rescueIn(camp)!.id }, ctx);
    expect(musterModel(going, ctx, false).choices.find(({ fighterId }) => fighterId === patient.id)).toMatchObject({ enabled: false, checked: false });
  });

  it("stays in bed once the wound would have mended", () => {
    const mended = updateFighter(camp, patient.id, { condition: { kind: "ready" } });
    const row = campModel(mended, ctx).roster.find(({ fighterId }) => fighterId === patient.id);
    expect(row).toMatchObject({ recovering: true, badge: expect.anything() });
  });

  it("is talked of in camp by the name of whoever is missing, for as long as it lasts", () => {
    const { talkOfTheCamp } = campModel(camp, ctx);
    expect(Object.keys(talkOfTheCamp)).toEqual(expect.arrayContaining(Object.keys(MIX_UP.sayings)));
    const all = Object.values(talkOfTheCamp).flat();
    expect(all.some((saying) => saying.includes(patient.name))).toBe(true);
    expect(all.some((saying) => saying.includes("{"))).toBe(false);
    expect(campModel(newCampaign(ctx), ctx).talkOfTheCamp).toEqual({});
  });
});

describe("bringing them home", () => {
  const rescue = rescueIn(camp)!;
  const fetched = win(camp, rescue.id, false);

  it("is on the board as a mission whose prize is that fighter", () => {
    const sheet = boardModel(camp, ctx).missions.find(({ missionId }) => missionId === rescue.id);
    expect(sheet?.reward).toEqual([patient.name]);
    expect(sheet?.description).toContain(patient.name);
  });

  it("has them home with all they had, and the devil gone", () => {
    const { swappedFor: _devil, condition: _wound, ...asTheyWere } = patient;
    const home = run(fetched, { type: "enterCamp" }, ctx);
    const back = home.warband.fighters.find(({ id }) => id === patient.id);
    expect(back).toMatchObject(asTheyWere);
    expect(back?.swappedFor).toBeUndefined();
    const { roster, talkOfTheCamp, lastBattle } = campModel(home, ctx);
    expect(roster.find(({ fighterId }) => fighterId === patient.id)?.recruitId).toBe(patient.recruitId);
    expect(Object.values(talkOfTheCamp).flat().filter((saying) => saying.includes(patient.name))).toEqual([]);
    // They come home with those who went for them.
    expect(lastBattle.team).toContain(patient.id);
  });

  it("is told to whoever tended the devil, by name", () => {
    const client = clientModel(fetched.lastAftermath!, ctx);
    expect(client?.villagerId).toBe(rescue.client);
    expect(JSON.stringify(client)).toContain(patient.name);
    expect(aftermathModel(fetched, ctx).brought).toContain(patient.name);
    expect(aftermathModel(mixedUp, ctx).brought ?? "").not.toContain(patient.name);
  });
});

describe("how often it comes about", () => {
  const byChance = (state: CampaignState): CampaignState => ({ ...state, drolleries: { byChance: { [WRONG_PATIENT]: state.warband.battlesPlayed }, switchedOn: [] } });

  const after = (state: CampaignState, battlesPlayed: number): CampaignState => byChance({ ...state, warband: { ...state.warband, battlesPlayed } });

  it("is once in a campaign by chance, and as often as an admin likes", () => {
    expect(drolleriesNow(after(newCampaign(ctx), 3), ctx)).toEqual([WRONG_PATIENT]);
    expect(drolleriesNow(after(camp, 3), ctx)).toEqual([]);
    const done = win(camp, rescueIn(camp)!.id, false);
    expect(drolleriesNow(after(done, 3), ctx)).toEqual([]);
    expect(drolleriesNow(done, ctx)).toEqual([WRONG_PATIENT]);
  });

  it("leaves a new band alone, as after the fight for the gate, but for an admin", () => {
    expect(drolleriesNow(after(newCampaign(ctx), 1), ctx)).toEqual([]);
    expect(drolleriesNow(switchedOn, ctx)).toEqual([WRONG_PATIENT]);
  });

  it("can be had at once from the fighter's card, and taken back", () => {
    const [status] = fighterStatuses(ctx).filter(({ id }) => id === "left-in-hell");
    const fresh = newCampaign(ctx);
    const [fighter] = fresh.warband.fighters;
    const set = (state: CampaignState, statusIds: readonly string[]) => run(state, { type: "setStatuses", fighterId: fighter!.id, statusIds }, ctx);
    const left = set(fresh, [status!.id]);
    expect(MIX_UP.foes).toContain(swappedIn(left.warband)?.swappedFor);
    expect(rescueIn(left)).toBeDefined();
    expect(swappedIn(set(left, []).warband)).toBeUndefined();
  });

  it("tells an admin what there is to see", () => {
    const choice = milestonesModel(MILESTONES, camp, ctx)?.groups.flatMap(({ choices }) => choices).find(({ id }) => id.endsWith(WRONG_PATIENT));
    expect(choice?.label).toBe(rescueIn(camp)?.name);
  });
});
