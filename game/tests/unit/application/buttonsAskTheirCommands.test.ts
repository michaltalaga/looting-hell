import { describe, expect, it } from "vitest";
import type { Command } from "../../../src/application/commands/command";
import { boardModel } from "../../../src/application/presenters/boardModel";
import { campModel } from "../../../src/application/presenters/campModel";
import { mapModel } from "../../../src/application/presenters/mapModel";
import { musterModel } from "../../../src/application/presenters/musterModel";
import type { ActionModel } from "../../../src/application/view/viewModel";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { attempt, context, mustered, newCampaign, refusalOf, updateFighter, withFunds, withLevels } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const [first, second] = camp.warband.fighters.map(({ id }) => id) as [string, string];
const wounded = (state: CampaignState, ...ids: readonly string[]) => ids.reduce((now, id) => updateFighter(now, id, { condition: { kind: "recovering", injuryId: "deep-wounds", battlesToMiss: 1 } }), state);
const allWounded = wounded(camp, ...camp.warband.fighters.map(({ id }) => id));

/** Camps in which different things can and can't be done. */
const CAMPS: Readonly<Record<string, CampaignState>> = {
  rich: withFunds(withLevels(wounded(camp, first), { "gaping-jaw": 1 }), 100_000),
  poor: withFunds(wounded(camp, first), 0),
  "in debt": updateFighter(withFunds(camp, 100_000), second, { owed: 5 }),
  full: { ...withFunds(camp, 100_000), warband: { ...camp.warband, fighters: Array.from({ length: 40 }, (_, index) => ({ ...camp.warband.fighters[0]!, id: `f${index}` })) } },
};

/** Whether a click on this would do what the button says, and is refused where the button is closed. */
function expectToAgree(action: ActionModel, state: CampaignState): void {
  const outcome = attempt(state, action.intent as Command, ctx);
  expect({ ...action, enabled: outcome.ok }).toEqual(action);
  expect(action.reason === null).toBe(outcome.ok);
}

describe("a button that gives a command", () => {
  it.each(Object.entries(CAMPS))("is open in camp just when the command goes ahead: %s", (_, state) => {
    const { hires, improvements, roster, toMissions, toMap } = campModel(state, ctx);
    const actions = [toMissions, toMap, ...hires.map(({ fighter }) => fighter.action), ...roster.map(({ action }) => action), ...improvements.flatMap(({ action, tearDown }) => [action, tearDown?.action ?? null])];
    const buttons = actions.filter((action) => action !== null);
    expect(buttons.length).toBeGreaterThan(hires.length);
    for (const button of buttons) expectToAgree(button, state);
  });

  it("offers in the camp seen behind the missions' board what the camp itself offers", () => {
    const state = CAMPS["rich"]!;
    expect(campModel({ ...state, phase: "board" }, ctx)).toEqual(campModel(state, ctx));
  });

  it("offers in the camp seen behind the map of hell what the camp itself offers, and a way back to it", () => {
    const map = mapModel({ ...CAMPS["rich"]!, phase: "map" }, ctx);
    expect(map.camp).toEqual(campModel(CAMPS["rich"]!, ctx));
    expectToAgree(map.back, { ...CAMPS["rich"]!, phase: "map" });
  });

  it("takes a mission, and goes anywhere in hell, only while somebody can go", () => {
    const wentTo = (state: CampaignState) => mapModel(state, ctx).levels.flatMap(({ districts }) => districts.map(({ raid }) => raid));
    expect(wentTo(camp).length).toBeGreaterThan(0);
    for (const state of [camp, allWounded]) for (const { action } of [...boardModel(state, ctx).missions, ...wentTo(state)]) expectToAgree(action, state);
    const { intent } = boardModel(camp, ctx).missions.find(({ action }) => action.enabled)!.action;
    expect(refusalOf(attempt(allWounded, intent as Command, ctx)).code).toBe("nobodyFit");
  });

  it("opens a way further down into hell only for whoever has what it takes", () => {
    const having = (more: Partial<CampaignState["warband"]>): CampaignState => ({ ...camp, warband: { ...camp.warband, ...more } });
    const [barred, open] = [having({ missionsDone: ["toll-gate", "cold-ovens"] }), having({ stash: [{ lootId: "toe-of-st-servatius", amount: 1 }] })];
    for (const state of [barred, open]) expectToAgree(mapModel(state, ctx).below!.way!.open, state);
  });

  it("lets a team be picked and sent out as its commands would", () => {
    const state = wounded(mustered(ctx, camp), second);
    for (const { intent, enabled } of musterModel(state, ctx, false).choices) expect(attempt(state, intent as Command, ctx).ok).toBe(enabled);
    const nobody = { ...state, musterSelection: [] };
    for (const team of [state, nobody]) expect(musterModel(team, ctx, false).fight.enabled).toBe(attempt(team, { type: "joinBattle", dice: 0 }, ctx).ok);
    expect(musterModel(state, ctx, true).fight).toMatchObject({ enabled: false, reason: expect.any(String) as string });
  });
});
