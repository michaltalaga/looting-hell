import type { CampaignStep } from "../../domain/chronicle";
import { stateAfter } from "../../domain/chronicle";
import type { CampaignState } from "../../domain/model/campaign";

/** Every step of the campaign being played, for going back to any of them. */
export class Chronicle {
  private readonly kept: CampaignStep[] = [];

  constructor(steps: readonly CampaignStep[] = []) {
    for (const step of steps) this.add(step);
  }

  get steps(): readonly CampaignStep[] {
    return this.kept;
  }

  /** Adds the next step. One that doesn't follow the last kept is left out: those between weren't kept, so it couldn't be gone back to. */
  add(step: CampaignStep): void {
    if (step.number === this.kept.length + 1) this.kept.push(step);
  }

  /** The campaign as it stood after a step. */
  stateAfter(number: number): CampaignState {
    return stateAfter(this.kept, number);
  }
}
