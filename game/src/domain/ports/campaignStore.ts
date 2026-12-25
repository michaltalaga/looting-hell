import type { CampaignStep } from "../chronicle";
import type { CampaignState } from "../model/campaign";

/** Where the campaign being played is kept between visits. */
export interface CampaignStore {
  load(): CampaignState | null;
  /** Keeps the campaign as it is now, and the step that led to it. */
  save(state: CampaignState, step: CampaignStep): void;
}
