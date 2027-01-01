import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import type { BoardScreenModel } from "../view/viewModel";
import { campModel } from "./campModel";
import { commandAction } from "./commandAction";
import { onTheBoard } from "./errands";
import { backHome } from "./words";

/** The board of missions, read in the camp: every one on offer to the warband, each to be taken down and a team picked for it. */
export function boardModel(state: CampaignState, context: CampaignContext): BoardScreenModel {
  return {
    kind: "board",
    camp: campModel(state, context),
    heading: context.theme.skin.phaseNames.board,
    missions: onTheBoard(state, context).map((card) => ({ ...card, action: commandAction("Take it", { type: "chooseMission", missionId: card.missionId }, state, context) })),
    none: context.theme.skin.noMissions,
    back: commandAction(backHome(context), { type: "goTo", phase: "camp" }, state, context),
  };
}
