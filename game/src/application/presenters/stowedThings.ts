import type { CampaignState } from "../../domain/model/campaign";
import { keptByClient } from "../../domain/model/mission";
import type { CampaignContext } from "../campaignContext";
import type { StowedModel } from "../view/stowedModel";
import { improvementsHere, waitingFor } from "./campPlace";

/** All that those who had missions done were brought and still have, in the order it came, and what was brought to build with and isn't built with yet. Whether there is a place for it in the camp is up to what stands there. */
export function stowedThings(state: CampaignState, context: CampaignContext): readonly StowedModel[] {
  return [...keptByClients(state, context), ...readyToBuildWith(state, context)];
}

function readyToBuildWith(state: CampaignState, context: CampaignContext): readonly StowedModel[] {
  return improvementsHere(state, context).flatMap(({ id: ownerId }) => {
    const thing = waitingFor(ownerId, state, context)?.thing;
    return thing?.isHere ? [{ id: thing.lootId, ownerId, propId: thing.propId }] : [];
  });
}

function keptByClients({ warband }: CampaignState, { missions, theme }: CampaignContext): readonly StowedModel[] {
  return (warband.missionsDone ?? []).flatMap((id) => {
    const mission = missions.mission(id);
    const propId = mission && keptByClient(mission, theme.loot);
    return mission?.client && propId ? [{ id, ownerId: mission.client, propId }] : [];
  });
}
