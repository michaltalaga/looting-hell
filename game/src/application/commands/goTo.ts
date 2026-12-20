import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { defaultSelection } from "../queries";
import type { Command, CommandHandler } from "./command";
import { accepted, refused } from "./command";

/** Moves between the home and the muster; back to the muster only for a mission already chosen. The aftermath is left with enterCamp. */
export const goTo: CommandHandler<Extract<Command, { type: "goTo" }>> = (state, command, context) => {
  const from = command.phase === "muster" ? "camp" : "muster";
  if (state.phase !== from) return refused({ code: "wrongPhase", expected: from, actual: state.phase });
  if (command.phase === "muster" && !state.missionId) return refused({ code: "noMission" });
  const musterSelection = command.phase === "muster" ? selectionOnArrival(state, context) : state.musterSelection;
  return accepted({ ...state, phase: command.phase, musterSelection }, { type: "phaseChanged", phase: command.phase });
};

/** Keeps the last choice where it still holds; starts from a default when nothing is left. */
export function selectionOnArrival(state: CampaignState, context: CampaignContext): readonly string[] {
  const stillEligible = state.musterSelection.filter((id) => state.warband.fighters.some((fighter) => fighter.id === id && context.ruleset.muster.isEligible(fighter)));
  return stillEligible.length > 0 ? stillEligible : defaultSelection(context, state);
}
