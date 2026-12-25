import { applyEvents } from "./applyEvent";
import type { DomainEvent, StateEvent } from "./events";
import type { CampaignState } from "./model/campaign";
import type { Step } from "./steps";
import { wayTo } from "./steps";

/** What one command made happen in a campaign. */
export interface CampaignStep extends Step<DomainEvent> {
  /** When it was, in milliseconds since 1970. */
  readonly at: number;
  /** Seconds the player played since the step before it; not known of an older one. */
  readonly played?: number;
}

/** The steps that led to how the campaign stood after one of them, without what was gone back from. */
export function campaignWayTo(steps: readonly CampaignStep[], number: number): readonly CampaignStep[] {
  return wayTo(steps, number, "campaignOpened");
}

/** How the campaign stood after one of its steps, made again from what happened in it. */
export function stateAfter(steps: readonly CampaignStep[], number: number): CampaignState {
  const [opened, ...since] = campaignWayTo(steps, number).flatMap(({ events }) => events as readonly StateEvent[]);
  if (opened?.type !== "campaignOpened") throw new Error("The campaign's steps don't begin with how it stood");
  return applyEvents(opened.campaign, since);
}
