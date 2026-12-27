import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

/** Takes a mission off the board, or straight from home, and goes to the muster to choose who goes on it, if anybody can. */
export const chooseMission: CommandHandler<Extract<Command, { type: "chooseMission" }>> = (state, command, context) => {
  const wrongPhase = state.phase === "camp" ? null : requirePhase(state, "board");
  if (wrongPhase) return refused(wrongPhase);
  const offered = context.missions.missionsFor(state.warband.typeId).some((mission) => mission.id === command.missionId);
  if (!offered) return refused({ code: "unknownMission", missionId: command.missionId });
  if (!state.warband.fighters.some((fighter) => context.ruleset.muster.isEligible(fighter))) return refused({ code: "nobodyFit" });
  return accepted(
    state,
    { type: "missionChosen", missionId: command.missionId },
    { type: "musterChanged", selection: selectionOnArrival(state, context) },
    { type: "phaseChanged", phase: "muster" },
  );
};

/** Those picked last who can still go: the team of the last mission, less its dead and wounded, or nobody before the first. */
function selectionOnArrival(state: CampaignState, context: CampaignContext): readonly string[] {
  return state.musterSelection.filter((id) => state.warband.fighters.some((fighter) => fighter.id === id && context.ruleset.muster.isEligible(fighter)));
}
