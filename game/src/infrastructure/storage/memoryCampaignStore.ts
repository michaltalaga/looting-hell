import type { CampaignStep } from "../../domain/chronicle";
import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignStore } from "../../domain/ports/campaignStore";

/** Keeps the campaign in memory only: for tests and the server. */
export class MemoryCampaignStore implements CampaignStore {
  private saved: CampaignState | null;
  private readonly kept: CampaignStep[] = [];

  constructor(initial: CampaignState | null = null) {
    this.saved = initial;
  }

  load(): CampaignState | null {
    return this.saved;
  }

  save(state: CampaignState, step: CampaignStep): void {
    this.saved = state;
    this.kept.push(step);
  }

  steps(): Promise<readonly CampaignStep[]> {
    return Promise.resolve([...this.kept]);
  }
}
