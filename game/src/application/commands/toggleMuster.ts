import { findFighter } from "../../domain/model/warband";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

/** Adds a fighter to the muster or takes them out of it. */
export const toggleMuster: CommandHandler<Extract<Command, { type: "toggleMuster" }>> = (state, command, context) => {
  const wrongPhase = requirePhase(state, "muster");
  if (wrongPhase) return refused(wrongPhase);
  const fighter = findFighter(state.warband, command.fighterId);
  if (!fighter) return refused({ code: "unknownFighter", fighterId: command.fighterId });
  const selected = state.musterSelection.includes(fighter.id);
  if (!selected && !context.ruleset.muster.isEligible(fighter)) {
    return refused({ code: "notEligible", fighterId: fighter.id });
  }
  const max = context.ruleset.muster.maxFighters;
  if (!selected && state.musterSelection.length >= max) return refused({ code: "musterFull", max });
  const selection = selected
    ? state.musterSelection.filter((id) => id !== fighter.id)
    : [...state.musterSelection, fighter.id];
  return accepted({ ...state, musterSelection: selection }, { type: "musterChanged", selection });
};
