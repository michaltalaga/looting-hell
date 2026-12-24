import { describe, expect, it } from "vitest";
import type { CampaignContext } from "../../../src/application/campaignContext";
import { chosenMission, encounterOf, missionsOffered, previewMuster } from "../../../src/application/queries";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { RandomSource } from "../../../src/domain/ports/randomSource";
import { SimulatedBattle } from "../../../src/infrastructure/battle/simulatedBattle";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { attempt, context, newCampaign, refusalOf, run, sendEveryone } from "../support/fixtures";

const BATTLES_PER_CAMPAIGN = 200;
const SEEDS = [1, 2, 3, 4, 5];
/** How many go in a new team: a band sent whole comes home wounded whole. */
const TEAM = 7;

/** A greedy player: heals everyone, hires when there is room, then builds whatever it can still afford. */
function spend(state: CampaignState, ctx: CampaignContext): CampaignState {
  let current = state;
  const tryCommand = (command: Parameters<typeof attempt>[1]) => {
    const outcome = attempt(current, command, ctx);
    if (outcome.ok) current = outcome.state;
    return outcome.ok;
  };
  for (const fighter of current.warband.fighters) tryCommand({ type: "heal", fighterId: fighter.id });
  const type = ctx.theme.warbandTypes[0];
  for (const recruit of type?.recruits ?? []) tryCommand({ type: "hire", recruitId: recruit.id });
  for (const improvement of ctx.homeRulesFor(current.warband.typeId).improvements()) tryCommand({ type: "raise", improvementId: improvement.id });
  return current;
}

/** Takes the first mission on offer with what is left of the last team, or a new one once none of it is fit; null when nobody is. */
function toMuster(state: CampaignState, ctx: CampaignContext): CampaignState | null {
  const [first] = missionsOffered(ctx, state);
  const mustering = run(state, { type: "chooseMission", missionId: first?.id ?? "" }, ctx);
  if (mustering.musterSelection.length > 0) return mustering;
  const team = state.warband.fighters.filter((fighter) => ctx.ruleset.muster.isEligible(fighter)).slice(0, TEAM);
  return team.length > 0 ? team.reduce((current, { id }) => run(current, { type: "toggleMuster", fighterId: id }, ctx), mustering) : null;
}

/** Fights the chosen mission's guards with the sealed roster. */
function fightMission(battle: SimulatedBattle, state: CampaignState, ctx: CampaignContext) {
  const mission = chosenMission(ctx, state);
  if (!mission) throw new Error("No mission chosen");
  return battle.fight(previewMuster(ctx, state).roster, encounterOf(ctx, mission));
}

async function playCampaign(ctx: CampaignContext, battleRandom: RandomSource, battles: number) {
  const battle = new SimulatedBattle(ctx.theme, battleRandom);
  let state = newCampaign(ctx);
  let lowestFunds = state.funds;
  let wipedOut = false;
  for (let i = 0; i < battles; i += 1) {
    state = spend(state, ctx);
    const mustering = toMuster(state, ctx);
    if (!mustering) {
      wipedOut = true;
      break;
    }
    state = mustering;
    const report = await fightMission(battle, state, ctx);
    state = run(state, { type: "recordBattle", report }, ctx);
    state = run(state, { type: "enterCamp" }, ctx);
    lowestFunds = Math.min(lowestFunds, state.funds);
  }
  return { state, lowestFunds, wipedOut };
}

describe("long campaigns", () => {
  it.each(SEEDS)("never go into debt and keep a warband alive (seed %i)", async (seed) => {
    const ctx = context(undefined, new SeededRandom(seed));
    const { state, lowestFunds, wipedOut } = await playCampaign(ctx, new SeededRandom(seed * 7919), BATTLES_PER_CAMPAIGN);
    expect(lowestFunds).toBeGreaterThanOrEqual(0);
    expect(wipedOut).toBe(false);
    expect(state.warband.fighters.length).toBeGreaterThan(0);
    expect(state.warband.battlesPlayed).toBe(BATTLES_PER_CAMPAIGN);
  });

  it("lets a warband that keeps losing get back on its feet", async () => {
    const ctx = context(undefined, new SeededRandom(11));
    let state = newCampaign(ctx);
    state = { ...state, funds: 0 };
    const battle = new SimulatedBattle(ctx.theme, new SeededRandom(12));
    for (let i = 0; i < 20; i += 1) {
      state = spend(state, ctx);
      const mustering = toMuster(state, ctx);
      if (!mustering) break;
      state = mustering;
      state = run(state, { type: "recordBattle", report: await fightMission(battle, state, ctx) }, ctx);
      state = run(state, { type: "enterCamp" }, ctx);
    }
    expect(state.funds + state.warband.fighters.length).toBeGreaterThan(0);
    expect(state.warband.fighters.some((f) => f.experience > 0)).toBe(true);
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
