import type { CampaignState } from "../../domain/model/campaign";
import type { MissionDefinition } from "../../domain/model/mission";
import type { CampaignContext } from "../campaignContext";
import { missionsOffered } from "../queries";
import type { MissionOfferModel } from "../view/missionCardModel";
import type { BoardScreenModel } from "../view/viewModel";
import { campModel } from "./campModel";
import { commandAction } from "./commandAction";
import { missionCard } from "./missionModel";
import { backHome } from "./words";

/** The board of missions, read in the camp: every one on offer to the warband, each to be taken down and a team picked for it. */
export function boardModel(state: CampaignState, context: CampaignContext): BoardScreenModel {
  return {
    kind: "board",
    camp: campModel(state, context),
    heading: context.theme.skin.phaseNames.board,
    missions: missionsOffered(context, state).map((mission) => missionOnOffer(mission, state, context)),
    none: context.theme.skin.noMissions,
    back: commandAction(backHome(context), { type: "goTo", phase: "camp" }, state, context),
  };
}

function missionOnOffer(mission: MissionDefinition, state: CampaignState, context: CampaignContext): MissionOfferModel {
  return { ...missionCard(mission, state, context), action: commandAction("Take it", { type: "chooseMission", missionId: mission.id }, state, context) };
}
