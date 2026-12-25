import type { CampaignStep } from "../domain/chronicle";
import type { DomainEvent } from "../domain/events";
import type { CampaignState } from "../domain/model/campaign";
import type { Refusal } from "../domain/model/refusal";
import type { Clock } from "../domain/ports/clock";
import type { PlayTimer } from "../domain/ports/playTimer";
import type { EventBus } from "../domain/ports/eventBus";
import type { CampaignContext } from "./campaignContext";
import type { Command, Outcome } from "./commands/command";
import type { CommandHandlers } from "./commands/handlers";
import { handle } from "./commands/handlers";
import type { MusterPreview } from "./queries";
import { previewMuster } from "./queries";

/** Everything the session announces: the domain's facts, then the new state with the step that led to it; and refusals. */
export type SessionEvent =
  | DomainEvent
  | { readonly type: "stateChanged"; readonly state: CampaignState; readonly step: CampaignStep }
  | { readonly type: "commandRefused"; readonly command: Command; readonly refusal: Refusal };

/**
 * Holds the current campaign state. Every change goes through a command; every
 * accepted command is a step of the campaign, numbered in order and announced on the bus, so listeners never poll.
 */
export class CampaignSession {
  private readonly context: CampaignContext;
  private readonly bus: EventBus<SessionEvent>;
  private readonly handlers: CommandHandlers;
  private readonly clock: Clock;
  private readonly timer: PlayTimer | null;
  private current: CampaignState;

  constructor(context: CampaignContext, bus: EventBus<SessionEvent>, handlers: CommandHandlers, clock: Clock, current: CampaignState, timer: PlayTimer | null = null) {
    this.context = context;
    this.bus = bus;
    this.handlers = handlers;
    this.clock = clock;
    this.current = current;
    this.timer = timer;
  }

  get state(): CampaignState {
    return this.current;
  }

  /** Begins the campaign's chronicle with how it stands: for a new game, and for one saved before campaigns had chronicles. */
  open(): void {
    if (this.current.steps === undefined) this.commit(this.current, [{ type: "campaignOpened", campaign: this.current }]);
  }

  dispatch(command: Command): Outcome {
    const outcome = handle(this.handlers, this.current, command, this.context);
    if (outcome.ok) this.commit(outcome.state, outcome.events);
    else this.bus.publish({ type: "commandRefused", command, refusal: outcome.refusal });
    return outcome;
  }

  musterPreview(): MusterPreview {
    return previewMuster(this.context, this.current);
  }

  private commit(state: CampaignState, events: readonly DomainEvent[]): void {
    if (events.length === 0) return;
    const step: CampaignStep = { number: (this.current.steps ?? 0) + 1, at: this.clock.now(), ...(this.timer ? { played: this.timer.take() } : {}), events };
    this.current = { ...state, steps: step.number };
    for (const event of events) this.bus.publish(event);
    this.bus.publish({ type: "stateChanged", state: this.current, step });
  }
}
