import type { BattleReport } from "../../domain/contracts/battleReport";
import { applyEvents } from "../../domain/applyEvent";
import type { StateEvent } from "../../domain/events";
import type { AftermathRecord, BattleOutcome } from "../../domain/model/aftermath";
import type { CampaignState } from "../../domain/model/campaign";
import type { Warband } from "../../domain/model/warband";
import { findFighter } from "../../domain/model/warband";
import { runSteps } from "../../domain/rules/postBattle";
import { isDrolleryNow, rollDrolleries } from "../drolleries/drolleries";
import { chosenMission, hooksFor } from "../queries";
import { reportProblem } from "../reportCheck";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

const UNKNOWN_OPPONENT = "an unknown warband";

/** Runs the post-battle sequence on a battle report, for the mission chosen, and moves on to the aftermath. */
export const recordBattle: CommandHandler<Extract<Command, { type: "recordBattle" }>> = (state, command, context) => {
  const wrongPhase = requirePhase(state, "muster");
  if (wrongPhase) return refused(wrongPhase);
  const problem = reportProblem(command.report, state.warband, context);
  if (problem) return refused({ code: "invalidReport", reason: problem });
  const mission = chosenMission(context, state);
  // First, so that what the battle leads to may come of them too, such as who is carried home.
  const rolled = rollDrolleries(state, context);
  const result = runSteps(context.ruleset.postBattle, {
    report: command.report,
    mission,
    theme: context.theme,
    hooks: hooksFor(context, state),
    random: context.random,
    hasDrollery: (drolleryId, campaign) => isDrolleryNow(drolleryId, campaign, context),
    campaign: applyEvents(state, rolled),
    events: [],
    aftermath: { ...firstAftermath(command.report, state.warband), missionId: mission?.id ?? null, ...(mission?.unpaid ? { unpaid: true } : {}) },
  });
  const recorded = (aftermath: AftermathRecord): StateEvent => ({ type: "battleRecorded", aftermath });
  const knowsWay = (campaign: CampaignState) => context.hell.knownTo(campaign.warband).below?.isFound === true;
  const foundWay = !knowsWay(state) && knowsWay(applyEvents(state, [...result.events, recorded(result.aftermath)]));
  const { course } = command.report;
  return accepted(state, ...rolled, ...result.events, recorded({ ...result.aftermath, ...(foundWay ? { foundWay } : {}) }), ...(course ? [{ type: "battleFought", course } as const] : []), { type: "phaseChanged", phase: "aftermath" });
};

/** The aftermath before any step has run: who fought, who took them out, and the result. */
export function firstAftermath(report: BattleReport, warband: Warband): AftermathRecord {
  const opponent = report.participants.find((participant) => participant.warbandId !== warband.id);
  return {
    reportId: report.id,
    opponentName: opponent?.warbandName ?? UNKNOWN_OPPONENT,
    outcome: outcomeFor(report, warband.id),
    ...(report.objectiveMet === undefined ? {} : { objectiveMet: report.objectiveMet }),
    ...(report.broughtBy === undefined ? {} : { broughtBy: report.broughtBy }),
    rounds: report.rounds,
    locationTag: report.locationTag,
    fighters: report.fighters
      .filter((result) => result.warbandId === warband.id)
      .map((result) => ({ result, fighter: findFighter(warband, result.fighterId) }))
      .map(({ result, fighter }) => ({
        fighterId: result.fighterId,
        name: fighter?.name ?? result.fighterId,
        ...(fighter ? { recruitId: fighter.recruitId, lastingInjuries: fighter.lastingInjuries } : {}),
        ...(fighter?.leadsAs === undefined ? {} : { leadsAs: fighter.leadsAs }),
        takenOutBy: result.takenOut?.by ?? null,
        injuryId: null,
        died: false,
        experienceGained: 0,
        advances: [],
      })),
    loot: [],
    underdog: null,
    abilitiesUsed: report.abilitiesUsed
      .filter((use) => use.warbandId === warband.id)
      .map((use) => ({ abilityId: use.abilityId, round: use.round })),
    fundsGained: 0,
  };
}

function outcomeFor(report: BattleReport, warbandId: string): BattleOutcome {
  if (report.winnerWarbandId === null) return "draw";
  return report.winnerWarbandId === warbandId ? "won" : "lost";
}
