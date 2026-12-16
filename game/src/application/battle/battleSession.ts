import type { BattleEvent } from "../../domain/battle/battleEvents";
import type { BattleRefusal } from "../../domain/battle/battleRefusal";
import type { BattleState, SideId } from "../../domain/battle/battleState";
import type { SideController } from "../../domain/battle/ports/sideController";
import type { EventBus } from "../../domain/ports/eventBus";
import type { BattleCommand, BattleContext, BattleOutcome } from "./battleCommands";
import { handleBattleCommand } from "./battleCommands";

/** Everything a battle announces: its facts, and the commands it turned down. */
export type BattleSessionEvent =
  | BattleEvent
  | { readonly type: "battleRefused"; readonly command: BattleCommand; readonly refusal: BattleRefusal };

/**
 * Holds one battle's state. Every change goes through a command or the flow, and is announced on
 * the bus. Each side's controller is asked for its orders in the same way, whoever it is.
 */
export class BattleSession {
  private readonly context: BattleContext;
  private readonly bus: EventBus<BattleSessionEvent>;
  private current: BattleState;

  constructor(context: BattleContext, bus: EventBus<BattleSessionEvent>, state: BattleState) {
    this.context = context;
    this.bus = bus;
    this.current = state;
  }

  get state(): BattleState {
    return this.current;
  }

  dispatch(command: BattleCommand): BattleOutcome {
    const outcome = handleBattleCommand(this.current, command, this.context);
    if (outcome.ok) this.commit(outcome.state, outcome.events);
    else this.bus.publish({ type: "battleRefused", command, refusal: outcome.refusal });
    return outcome;
  }

  /** Asks the controller of every side the flow lets act for its orders, and gives them. */
  consult(controllerOf: (sideId: SideId) => SideController | undefined): void {
    for (const sideId of this.context.flow.sidesToAct(this.current)) {
      const orders = controllerOf(sideId)?.decide(this.current, sideId, this.context) ?? [];
      for (const { fighterId, order } of orders) this.dispatch({ type: "order", sideId, fighterId, order });
    }
  }

  /** Lets this many seconds of battle pass. */
  advance(seconds: number): void {
    const step = this.context.flow.advance(this.current, seconds, this.context);
    this.commit(step.state, step.events);
  }

  private commit(state: BattleState, events: readonly BattleEvent[]): void {
    this.current = state;
    for (const event of events) this.bus.publish(event);
  }
}
