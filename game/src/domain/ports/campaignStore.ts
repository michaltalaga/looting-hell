import type { CampaignState } from "../model/campaign";

/** Where the campaign being played is kept between visits. */
export interface CampaignStore {
  load(): CampaignState | null;
  save(state: CampaignState): void;
}
