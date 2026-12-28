import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import type { Command, CommandHandler } from "./command";
import { missionsOffered, raidsOffered } from "../queries";
import { accepted, refused } from "./command";

/** Takes a mission off the board or a raid off the map of hell, from there or straight from home, and goes to the muster to choose who goes on it, if nothing bars the band from it and anybody can go. */
export const chooseMission: CommandHandler<Extract<Command, { type: "chooseMission" }>> = (state, command, context) => {
  if (state.phase === "aftermath" || state.phase === "muster") return refused({ code: "wrongPhase", expected: "board", actual: state.phase });
  const mission = [...missionsOffered(context, state), ...raidsOffered(context, state)].find(({ id }) => id === command.missionId);
  if (!mission) return refused({ code: "unknownMission", missionId: command.missionId });
  const bar = context.missions.barTo(mission, state.warband, state.home);
  if (bar) return refused(bar);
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
