import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalEvent, TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { EventBus } from "../../../domain/ports/eventBus";
import { landBlow } from "./landBlow";
import type { TacticalContext, TacticalOutcome } from "./tacticalCommands";
import { handleTacticalCommand } from "./tacticalCommands";

/** Holds one turn-based battle's state. Every change goes through a command or comes with time, and is announced on the bus. */
export class TacticalSession {
  readonly context: TacticalContext;
  private readonly bus: EventBus<TacticalSessionEvent>;
  private current: TacticalState;

  constructor(context: TacticalContext, bus: EventBus<TacticalSessionEvent>, state: TacticalState) {
    this.context = context;
    this.bus = bus;
    this.current = state;
  }

  get state(): TacticalState {
    return this.current;
  }

  /** Whether fighters are still walking or striking, so no one may act yet. */
  get busy(): boolean {
    return this.context.playback.busy(this.current.battle);
  }

  dispatch(command: TacticalCommand): TacticalOutcome {
    const outcome = handleTacticalCommand(this.current, command, this.context);
    if (!outcome.ok) {
      this.bus.publish({ type: "tacticalRefused", refusal: outcome.refusal });
      return outcome;
    }
    this.commit(outcome.state, outcome.events);
    return outcome;
  }

  /** Lets this many seconds pass: fighters walk on, a blow whose moment has come lands, and the battle's clock, which fighters breathe by, runs on. */
  advance(seconds: number): void {
    const { playback } = this.context;
    const { state, events } = landBlow({ ...this.current, battle: playback.advance(this.current.battle, seconds) }, this.context);
    this.commit(state, events);
  }

  private commit(state: TacticalState, events: readonly TacticalEvent[]): void {
    this.current = state;
    for (const event of events) this.bus.publish(event);
  }
}
