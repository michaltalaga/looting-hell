import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import type { Command, CommandHandler } from "./command";
import { accepted, refused } from "./command";

/** Moves between the home, the board of missions and the muster, the last only for a mission already chosen. The aftermath is left with enterCamp. */
export const goTo: CommandHandler<Extract<Command, { type: "goTo" }>> = (state, command, context) => {
  if (state.phase === "aftermath" || state.phase === command.phase) {
    return refused({ code: "wrongPhase", expected: command.phase === "camp" ? "muster" : "camp", actual: state.phase });
  }
  if (command.phase !== "muster") return accepted({ ...state, phase: command.phase }, { type: "phaseChanged", phase: command.phase });
  if (!state.missionId) return refused({ code: "noMission" });
  return accepted({ ...state, phase: "muster", musterSelection: selectionOnArrival(state, context) }, { type: "phaseChanged", phase: "muster" });
};

/** Those picked last who can still go: the team of the last mission, less its dead and wounded, or nobody before the first. */
export function selectionOnArrival(state: CampaignState, context: CampaignContext): readonly string[] {
  return state.musterSelection.filter((id) => state.warband.fighters.some((fighter) => fighter.id === id && context.ruleset.muster.isEligible(fighter)));
}
