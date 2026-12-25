import { homeRulesOf } from "../campaignContext";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase, requireStanding } from "./command";

/** Pulls an improvement down, every level of it, and sells what is left. Even a band that owes wages may: it is a way to the gold for them. */
export const tearDown: CommandHandler<Extract<Command, { type: "tearDown" }>> = (state, { improvementId }, context) => {
  const refusal = requirePhase(state, "camp") ?? requireStanding(state, improvementId, context);
  if (refusal) return refused(refusal);
  const amount = homeRulesOf(context, state).salvage(state.home, improvementId);
  return accepted(state, { type: "improvementRemoved", improvementId }, ...(amount > 0 ? [{ type: "fundsGained", amount, reason: "salvage", subjectId: improvementId } as const] : []));
};
