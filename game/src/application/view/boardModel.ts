import type { CampaignState } from "../../domain/model/campaign";
import type { MissionDefinition } from "../../domain/model/mission";
import type { CampaignContext } from "../campaignContext";
import { missionsOffered } from "../queries";
import { campModel } from "./campModel";
import { missionCard } from "./missionModel";
import type { BoardScreenModel, MissionOfferModel } from "./viewModel";
import { backHome } from "./words";

/** The board of missions, read in the camp: every one on offer to the warband, each to be taken down and a team picked for it. */
export function boardModel(state: CampaignState, context: CampaignContext): BoardScreenModel {
  return {
    kind: "board",
    camp: campModel(state, context),
    heading: context.theme.skin.phaseNames.board,
    missions: missionsOffered(context, state).map((mission) => missionOnOffer(mission, state, context)),
    back: { label: backHome(context), intent: { type: "goTo", phase: "camp" }, enabled: true, reason: null },
  };
}

function missionOnOffer(mission: MissionDefinition, state: CampaignState, context: CampaignContext): MissionOfferModel {
  const anyoneFit = state.warband.fighters.some((fighter) => context.ruleset.muster.isEligible(fighter));
  return {
    ...missionCard(mission, state, context),
    action: {
      label: "Choose who goes",
      intent: { type: "chooseMission", missionId: mission.id },
      enabled: anyoneFit,
      reason: anyoneFit ? null : "Nobody is fit to fight.",
    },
  };
}
