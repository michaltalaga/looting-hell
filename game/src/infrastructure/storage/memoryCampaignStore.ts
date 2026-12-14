import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignStore } from "../../domain/ports/campaignStore";

/** Keeps the campaign in memory only: for tests and the server. */
export class MemoryCampaignStore implements CampaignStore {
  private saved: CampaignState | null;

  constructor(initial: CampaignState | null = null) {
    this.saved = initial;
  }

  load(): CampaignState | null {
    return this.saved;
  }

  save(state: CampaignState): void {
    this.saved = state;
  }

  clear(): void {
    this.saved = null;
  }
}
