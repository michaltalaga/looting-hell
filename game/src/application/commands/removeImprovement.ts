import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase, requireStanding } from "./command";

/** Has an improvement gone and nothing else changed: how whoever makes the game clears a plot. */
export const removeImprovement: CommandHandler<Extract<Command, { type: "removeImprovement" }>> = (state, { improvementId }, context) => {
  const refusal = requirePhase(state, "camp") ?? requireStanding(state, improvementId, context);
  return refusal ? refused(refusal) : accepted(state, { type: "improvementRemoved", improvementId });
};
