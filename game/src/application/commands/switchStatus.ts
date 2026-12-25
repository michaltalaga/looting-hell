import { findFighter } from "../../domain/model/warband";
import { fighterStatuses } from "../debug/fighterStatuses";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

/** Gives a fighter in camp a status, such as a wound, or takes away one they have: how whoever makes the game sees what comes of it. */
export const switchStatus: CommandHandler<Extract<Command, { type: "switchStatus" }>> = (state, { fighterId, statusId }, context) => {
  const wrongPhase = requirePhase(state, "camp");
  if (wrongPhase) return refused(wrongPhase);
  const fighter = findFighter(state.warband, fighterId);
  if (!fighter) return refused({ code: "unknownFighter", fighterId });
  const status = fighterStatuses(context.ruleset).find(({ id }) => id === statusId);
  if (!status) return refused({ code: "unknownStatus", statusId });
  if (status.isOn(fighter)) return accepted(state, ...status.takeAway(fighter, state, context));
  const refusal = status.refusal(fighter, state, context);
  return refusal ? refused(refusal) : accepted(state, ...status.give(fighter, state, context));
};
