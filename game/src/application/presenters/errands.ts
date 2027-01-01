import type { CampaignState } from "../../domain/model/campaign";
import type { Errand } from "../campGrowth";
import { errandsOf } from "../campGrowth";
import type { CampaignContext } from "../campaignContext";
import { missionsOffered } from "../queries";
import type { MissionCardModel } from "../view/missionCardModel";
import { missionCard } from "./missionModel";

/** All that hangs on the board of missions: what somebody in the camp waits for first, then the special missions on offer. */
export function onTheBoard(state: CampaignState, context: CampaignContext): readonly MissionCardModel[] {
  return [...errandsOf(context, state).map((errand) => errandCard(errand, state, context)), ...missionsOffered(context, state).map((mission) => missionCard(mission, state, context))];
}

/** A thing somebody waits for as a mission of its own: in truth it is the raid that goes on where that thing is, told by what it is for. */
function errandCard({ raid, for: { needs } }: Errand, state: CampaignState, context: CampaignContext): MissionCardModel {
  return { ...missionCard(raid, state, context), ...needs.errand, print: needs.lootId };
}
