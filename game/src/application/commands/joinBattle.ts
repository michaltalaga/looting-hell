import { chosenMission, previewMuster } from "../queries";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

/** Sends the team into battle: noted with where the dice stood, so the same battle can be fought again. */
export const joinBattle: CommandHandler<Extract<Command, { type: "joinBattle" }>> = (state, { dice }, context) => {
  const wrongPhase = requirePhase(state, "muster");
  if (wrongPhase) return refused(wrongPhase);
  if (previewMuster(context, state).roster.fighters.length === 0) return refused({ code: "emptyMuster" });
  return accepted(state, { type: "battleJoined", missionId: chosenMission(context, state)?.id ?? null, dice });
};
