import { describe, expect, it } from "vitest";
import { tellingSteps } from "../../../../src/application/playRecord/toldSteps";
import type { CampaignState } from "../../../../src/domain/model/campaign";
import { context, firstMission, newCampaign, report, sessionFor, withFunds } from "../../support/fixtures";
import { WrittenRecording } from "../../support/writtenRecording";

const RICH = 5000;

/** A campaign that is played by commands, and what is told of it. */
function played(state: (campaign: CampaignState) => CampaignState = (campaign) => withFunds(campaign, RICH)) {
  const ctx = context();
  const { session, bus } = sessionFor(ctx, state(newCampaign(ctx)));
  const recording = new WrittenRecording();
  bus.subscribe(tellingSteps(recording));
  return { ctx, session, recording, last: () => recording.steps.at(-1)! };
}

describe("what is told of how a campaign is played", () => {
  it("follows a battle from the mission chosen to what came of it, by the number its own log goes by", () => {
    const { ctx, session, recording } = played();
    session.open();
    const mission = firstMission(ctx, session.state);
    session.dispatch({ type: "chooseMission", missionId: mission.id });
    const [first, second] = session.state.warband.fighters;
    for (const { id } of [first!, second!]) session.dispatch({ type: "toggleMuster", fighterId: id });
    session.dispatch({ type: "joinBattle", dice: 0 });
    session.dispatch({ type: "recordBattle", report: report(session.state, { takenOut: [first!.id] }) });

    const names = recording.steps.map(({ name }) => name).filter((name) => name !== "screen opened");
    expect(names).toEqual(["campaign begun", "mission chosen", "battle begun", "battle over"]);
    const told = (name: string) => recording.steps.find((step) => step.name === name)?.facts;
    expect(told("battle begun")).toMatchObject({ mission: mission.id, number: 1, team: [first!.recruitId, second!.recruitId] });
    expect(told("battle over")).toMatchObject({ mission: mission.id, number: 1, outcome: "won", fought: 2, fell: 1, battles: 1, gold: session.state.funds });
  });

  it("says what was bought and for how much, and how the band stands after it", () => {
    const { session, last } = played();
    session.dispatch({ type: "raise", improvementId: "bell-of-alarms" });
    expect(last()).toMatchObject({ name: "building raised", facts: { building: "bell-of-alarms", level: 1, gold: session.state.funds, band: session.state.warband.fighters.length } });
    expect(last().facts?.["cost"]).toBe(RICH - session.state.funds);
  });

  it("tells of what the game refused, and why", () => {
    const { session, last } = played((campaign) => withFunds(campaign, 0));
    session.dispatch({ type: "raise", improvementId: "bell-of-alarms" });
    expect(last()).toEqual({ name: "order refused", facts: { order: "raise", why: "insufficientFunds" } });
  });

  it("names nobody: what a player calls their band and its fighters stays with them", () => {
    const { ctx, session, recording } = played();
    session.open();
    session.dispatch({ type: "hire", recruitId: session.state.warband.fighters[1]!.recruitId });
    session.dispatch({ type: "chooseMission", missionId: firstMission(ctx, session.state).id });
    session.dispatch({ type: "toggleMuster", fighterId: session.state.warband.fighters[0]!.id });
    session.dispatch({ type: "joinBattle", dice: 0 });
    session.dispatch({ type: "recordBattle", report: report(session.state) });
    const all = JSON.stringify(recording.steps);
    for (const { name } of [session.state.warband, ...session.state.warband.fighters]) expect(all).not.toContain(name);
  });
});
