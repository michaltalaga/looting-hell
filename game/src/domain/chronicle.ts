import { applyEvents } from "./applyEvent";
import type { DomainEvent, StateEvent } from "./events";
import type { CampaignState } from "./model/campaign";

/** What one command made happen in a campaign, in order. Steps are numbered from one, in the order they came. */
export interface CampaignStep {
  readonly number: number;
  /** When it was, in milliseconds since 1970. */
  readonly at: number;
  readonly events: readonly DomainEvent[];
}

/**
 * How the campaign stood after one of its steps, made again from what happened in it. Going back is a step like any
 * other and nothing is ever struck out, so what was played before going back can be gone back to as well.
 */
export function stateAfter(steps: readonly CampaignStep[], number: number): CampaignState {
  const byNumber = new Map(steps.map((step) => [step.number, step]));
  const latestFirst: StateEvent[] = [];
  let next: number | null = number;
  while (next !== null) {
    const step = byNumber.get(next);
    if (!step) throw new Error(`The campaign has no step ${next}`);
    next = stepBefore(step, latestFirst);
  }
  const [opened, ...since] = latestFirst.reverse();
  if (opened?.type !== "campaignOpened") throw new Error("The campaign's steps don't begin with how it stood");
  return applyEvents(opened.campaign, since);
}

/** Notes what happened in a step, the last first, back to where the campaign it left off from stood: the step that led there, or none. */
function stepBefore({ number, events }: CampaignStep, latestFirst: StateEvent[]): number | null {
  for (const event of [...events].reverse()) {
    if (event.type === "wentBack") {
      if (event.to >= number) throw new Error(`Step ${number} goes back to a later one`);
      return event.to;
    }
    latestFirst.push(event);
    if (event.type === "campaignOpened") return null;
  }
  return number - 1;
}
