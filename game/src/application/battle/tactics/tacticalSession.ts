import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { EventBus } from "../../../domain/ports/eventBus";
import type { TacticalContext, TacticalOutcome } from "./tacticalCommands";
import { handleTacticalCommand } from "./tacticalCommands";

/** Holds one turn-based battle's state. Every change goes through a command or the playback, and every command's facts are announced on the bus. */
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
    this.current = outcome.state;
    for (const event of outcome.events) this.bus.publish(event);
    return outcome;
  }

  /** Lets this many seconds pass: what was decided plays out, and the battle's clock, which fighters breathe by, runs on. */
  advance(seconds: number): void {
    this.current = { ...this.current, battle: this.context.playback.advance(this.current.battle, seconds) };
  }
}
