import { homeRulesOf } from "../campaignContext";
import { raiseCheck } from "../campGrowth";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requireFunds, requireNoWagesOwed, requirePhase } from "./command";

/** Adds an improvement to the home that somebody there has asked for, or raises it a level, while no wages are owed. */
export const raise: CommandHandler<Extract<Command, { type: "raise" }>> = (state, command, context) => {
  const wrongPhase = requirePhase(state, "camp");
  if (wrongPhase) return refused(wrongPhase);
  const check = raiseCheck(context, state, command.improvementId);
  const [firstRefusal] = check.refusals;
  if (firstRefusal) return refused(firstRefusal);
  if (!check.nextLevel) return refused({ code: "maxLevel" });
  const owed = requireNoWagesOwed(state);
  if (owed) return refused(owed);
  const cost = check.nextLevel.cost;
  const short = requireFunds(state, cost);
  if (short) return refused(short);
  const { improvementId } = command;
  const rules = homeRulesOf(context, state);
  const home = rules.raise(state.home, improvementId);
  return accepted(
    state,
    { type: "improvementRaised", improvementId, level: rules.level(home, improvementId), missionsToBuild: rules.missionsToBuild(home, improvementId) },
    { type: "fundsSpent", amount: cost, reason: "raise", subjectId: improvementId },
  );
};
