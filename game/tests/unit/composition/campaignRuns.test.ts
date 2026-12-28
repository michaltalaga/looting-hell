import { describe, expect, it } from "vitest";
import type { CampaignContext } from "../../../src/application/campaignContext";
import type { CampaignSession } from "../../../src/application/campaignSession";
import { chosenMission, encounterOf, missionsOffered, previewMuster } from "../../../src/application/queries";
import type { CampaignStep } from "../../../src/domain/chronicle";
import { stateAfter } from "../../../src/domain/chronicle";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { RandomSource } from "../../../src/domain/ports/randomSource";
import { SimulatedBattle } from "../../../src/infrastructure/battle/simulatedBattle";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { attempt, context, firstMission, newCampaign, refusalOf, run, sendEveryone, sessionFor } from "../support/fixtures";

const BATTLES_PER_CAMPAIGN = 200;
const SEEDS = [1, 2, 3, 4, 5];
/** More gold than a campaign that long can cost. */
const PLENTY = 1_000_000;
/** How many go in a new team: a band sent whole comes home wounded whole. */
const TEAM = 7;

/** A greedy player: heals everyone, hires when there is room, then builds whatever it can still afford. */
function spend(session: CampaignSession, ctx: CampaignContext): void {
  for (const fighter of session.state.warband.fighters) session.dispatch({ type: "heal", fighterId: fighter.id });
  const type = ctx.theme.warbandTypes[0];
  for (const recruit of type?.recruits ?? []) session.dispatch({ type: "hire", recruitId: recruit.id });
  for (const improvement of ctx.homeRulesFor(session.state.warband.typeId).improvements()) session.dispatch({ type: "raise", improvementId: improvement.id });
}

/** Takes the first mission on offer with what is left of the last team, or a new one once none of it is fit; whether anybody is. */
function toMuster(session: CampaignSession, ctx: CampaignContext): boolean {
  session.dispatch({ type: "chooseMission", missionId: firstMission(ctx, session.state).id });
  if (session.state.musterSelection.length > 0) return true;
  const team = session.state.warband.fighters.filter((fighter) => ctx.ruleset.muster.isEligible(fighter)).slice(0, TEAM);
  for (const { id } of team) session.dispatch({ type: "toggleMuster", fighterId: id });
  return team.length > 0;
}

/** Fights the chosen mission's guards with the sealed roster. */
function fightMission(battle: SimulatedBattle, state: CampaignState, ctx: CampaignContext) {
  const mission = chosenMission(ctx, state);
  if (!mission) throw new Error("No mission chosen");
  return battle.fight(previewMuster(ctx, state).roster, encounterOf(ctx, mission));
}

/** Plays up to so many missions, or until nobody is fit to go. */
async function playCampaign(ctx: CampaignContext, battleRandom: RandomSource, battles: number, from: CampaignState = newCampaign(ctx)) {
  const battle = new SimulatedBattle(ctx.theme, battleRandom);
  const { session, events } = sessionFor(ctx, from);
  session.open();
  let wipedOut = false;
  for (let i = 0; i < battles && !wipedOut; i += 1) {
    spend(session, ctx);
    wipedOut = !toMuster(session, ctx);
    if (wipedOut) break;
    session.dispatch({ type: "recordBattle", report: await fightMission(battle, session.state, ctx) });
    session.dispatch({ type: "enterCamp" });
  }
  const stands = events.filter((event) => event.type === "stateChanged");
  return { state: session.state, stands, lowestFunds: Math.min(...stands.map(({ state }) => state.funds)), wipedOut };
}

describe("long campaigns", () => {
  it.each(SEEDS)("never go into debt, however they end (seed %i)", async (seed) => {
    const ctx = context(undefined, new SeededRandom(seed));
    const { state, lowestFunds } = await playCampaign(ctx, new SeededRandom(seed * 7919), BATTLES_PER_CAMPAIGN);
    expect(lowestFunds).toBeGreaterThanOrEqual(0);
    expect(state.warband.battlesPlayed).toBeGreaterThan(0);
  });

  it.each(SEEDS)("go on for as long as the band can pay for its wounds, once all that was asked for is done too (seed %i)", async (seed) => {
    const ctx = context(undefined, new SeededRandom(seed));
    const { state, wipedOut } = await playCampaign(ctx, new SeededRandom(seed * 7919), BATTLES_PER_CAMPAIGN, { ...newCampaign(ctx), funds: PLENTY });
    expect(wipedOut).toBe(false);
    expect(state.warband.battlesPlayed).toBe(BATTLES_PER_CAMPAIGN);
    expect(missionsOffered(ctx, state)).toEqual([]);
  });

  it("lets a warband that keeps losing get back on its feet", async () => {
    const ctx = context(undefined, new SeededRandom(11));
    const { state } = await playCampaign(ctx, new SeededRandom(12), 20, { ...newCampaign(ctx), funds: 0 });
    expect(state.funds + state.warband.fighters.length).toBeGreaterThan(0);
    expect(state.warband.fighters.some((f) => f.experience > 0)).toBe(true);
  });

  it("can be gone back to at any step, just as they stood, from what happened alone as it was saved", async () => {
    const ctx = context(undefined, new SeededRandom(21));
    const { stands } = await playCampaign(ctx, new SeededRandom(22), 60);
    const saved = JSON.parse(JSON.stringify(stands.map(({ step }) => step))) as CampaignStep[];
    const happened = new Set(saved.flatMap(({ events }) => events.map(({ type }) => type)));
    for (const type of ["fighterHired", "fighterDied", "fighterMended", "levelGained", "wagesOwed", "improvementLowered"] as const) expect(happened).toContain(type);
    for (const { state, step } of stands) expect(stateAfter(saved, step.number)).toEqual({ ...state, steps: undefined });
  });
});

describe("the divine test theme", () => {
  it("runs the whole loop with no fantasy assumptions", async () => {
    const ctx = context(DIVINE, new SeededRandom(3));
    let state = newCampaign(ctx);
    state = run(state, { type: "raise", improvementId: "patron-of-war" }, ctx);
    expect(refusalOf(attempt(state, { type: "raise", improvementId: "patron-of-thieves" }, ctx))).toEqual({
      code: "exclusive",
      groupId: "patron",
      takenBy: "patron-of-war",
    });
    expect(refusalOf(attempt(state, { type: "raise", improvementId: "quick-feet" }, ctx)).code).toBe("prerequisite");
    state = { ...state, funds: 100 };
    state = run(state, { type: "raise", improvementId: "shield-of-faith" }, ctx);
    state = sendEveryone(ctx, run(state, { type: "chooseMission", missionId: "vigil" }, ctx));
    const { roster } = previewMuster(ctx, state);
    expect(roster.abilities.map((a) => a.id)).toEqual(["ward"]);
    expect(roster.fighters.every((f) => f.stats["toughness"] === 4)).toBe(true);
    const report = await new SimulatedBattle(DIVINE, new SeededRandom(4)).fight(roster);
    state = run(state, { type: "recordBattle", report }, ctx);
    state = run(state, { type: "enterCamp" }, ctx);
    expect(state.phase).toBe("camp");
    expect(state.ledger.entries[0]).toEqual({ kind: "upkeep", subjectId: null, amount: -2 });
  });
});
