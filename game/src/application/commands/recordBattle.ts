import type { BattleReport } from "../../domain/contracts/battleReport";
import type { DomainEvent } from "../../domain/events";
import type { AftermathRecord, BattleOutcome } from "../../domain/model/aftermath";
import type { Warband } from "../../domain/model/warband";
import { findFighter } from "../../domain/model/warband";
import { runSteps } from "../../domain/rules/postBattle";
import { chosenMission, hooksFor } from "../queries";
import { reportProblem } from "../reportCheck";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

const UNKNOWN_OPPONENT = "an unknown warband";

/** Runs the post-battle sequence on a battle report, for the mission chosen, and moves on to the aftermath. */
export const recordBattle: CommandHandler<Extract<Command, { type: "recordBattle" }>> = (state, command, context) => {
  const wrongPhase = requirePhase(state, "muster");
  if (wrongPhase) return refused(wrongPhase);
  const problem = reportProblem(command.report, state.warband, context.theme);
  if (problem) return refused({ code: "invalidReport", reason: problem });
  const mission = chosenMission(context, state);
  const result = runSteps(context.ruleset.postBattle, {
    report: command.report,
    mission,
    theme: context.theme,
    hooks: hooksFor(context, state),
    random: context.random,
    warband: state.warband,
    funds: state.funds,
    aftermath: { ...firstAftermath(command.report, state.warband), missionId: mission?.id ?? null },
  });
  const deaths: DomainEvent[] = result.aftermath.fighters
    .filter((entry) => entry.died)
    .map((entry) => ({ type: "fighterDied", fighterId: entry.fighterId }));
  const { newLeaderId } = result.aftermath;
  const succession: DomainEvent[] = newLeaderId === undefined ? [] : [{ type: "leaderSucceeded", newLeaderId }];
  return accepted(
    {
      ...state,
      warband: { ...result.warband, battlesPlayed: result.warband.battlesPlayed + 1 },
      funds: result.funds,
      phase: "aftermath",
      lastAftermath: result.aftermath,
      battlesSinceUpkeep: state.battlesSinceUpkeep + 1,
      musterSelection: state.musterSelection.filter((id) => result.warband.fighters.some((f) => f.id === id)),
    },
    { type: "battleRecorded", reportId: command.report.id, fundsGained: result.aftermath.fundsGained },
    ...deaths,
    ...succession,
    { type: "phaseChanged", phase: "aftermath" },
  );
};

/** The aftermath before any step has run: who fought, who took them out, and the result. */
function firstAftermath(report: BattleReport, warband: Warband): AftermathRecord {
  const opponent = report.participants.find((participant) => participant.warbandId !== warband.id);
  return {
    reportId: report.id,
    opponentName: opponent?.warbandName ?? UNKNOWN_OPPONENT,
    outcome: outcomeFor(report, warband.id),
    rounds: report.rounds,
    locationTag: report.locationTag,
    fighters: report.fighters
      .filter((result) => result.warbandId === warband.id)
      .map((result) => ({ result, fighter: findFighter(warband, result.fighterId) }))
      .map(({ result, fighter }) => ({
        fighterId: result.fighterId,
        name: fighter?.name ?? result.fighterId,
        ...(fighter ? { recruitId: fighter.recruitId } : {}),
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
