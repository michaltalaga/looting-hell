import type { CampaignState } from "../../domain/model/campaign";
import { keptByClient } from "../../domain/model/mission";
import type { CampaignContext } from "../campaignContext";
import type { StowedModel } from "../view/stowedModel";

/** All that those who had missions done were brought and still have, in the order it came. Whether they have a place for it in the camp is up to what stands there. */
export function stowedThings({ warband }: Pick<CampaignState, "warband">, { missions, theme }: CampaignContext): readonly StowedModel[] {
  return (warband.missionsDone ?? []).flatMap((id) => {
    const mission = missions.mission(id);
    const propId = mission && keptByClient(mission, theme.loot);
    return mission?.client && propId ? [{ id, ownerId: mission.client, propId }] : [];
  });
}
