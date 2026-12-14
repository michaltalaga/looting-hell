import type { CampaignState } from "../model/campaign";

/** Where a campaign is kept between visits. */
export interface CampaignStore {
  load(): CampaignState | null;
  save(state: CampaignState): void;
  clear(): void;
}
