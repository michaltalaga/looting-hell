import type { DomainEvent } from "../domain/events";
import type { CampaignState } from "../domain/model/campaign";
import type { Refusal } from "../domain/model/refusal";
import type { EventBus } from "../domain/ports/eventBus";
import type { CampaignContext } from "./campaignContext";
import type { Command, Outcome } from "./commands/command";
import type { CommandHandlers } from "./commands/handlers";
import { handle } from "./commands/handlers";
import type { MusterPreview } from "./queries";
import { previewMuster } from "./queries";

/** Everything the session announces: the domain's facts, plus new state and refusals. */
export type SessionEvent =
  | DomainEvent
  | { readonly type: "stateChanged"; readonly state: CampaignState }
  | { readonly type: "commandRefused"; readonly command: Command; readonly refusal: Refusal };

/**
 * Holds the current campaign state. Every change goes through a command; every
 * accepted command is announced on the bus, so listeners never poll.
 */
export class CampaignSession {
  private readonly context: CampaignContext;
  private readonly bus: EventBus<SessionEvent>;
  private readonly handlers: CommandHandlers;
  private current: CampaignState;

  constructor(
    context: CampaignContext,
    bus: EventBus<SessionEvent>,
    handlers: CommandHandlers,
    current: CampaignState,
  ) {
    this.context = context;
    this.bus = bus;
    this.handlers = handlers;
    this.current = current;
  }

  get state(): CampaignState {
    return this.current;
  }

  dispatch(command: Command): Outcome {
    const outcome = handle(this.handlers, this.current, command, this.context);
    if (outcome.ok) this.commit(outcome.state, outcome.events);
    else this.bus.publish({ type: "commandRefused", command, refusal: outcome.refusal });
    return outcome;
  }

  /** Swaps in a whole new campaign, such as a fresh start. */
  replace(state: CampaignState): void {
    this.commit(state, [{ type: "campaignStarted", warbandId: state.warband.id }]);
  }

  musterPreview(): MusterPreview {
    return previewMuster(this.context, this.current);
  }

  private commit(state: CampaignState, events: readonly DomainEvent[]): void {
    this.current = state;
    for (const event of events) this.bus.publish(event);
    this.bus.publish({ type: "stateChanged", state });
  }
}
