import type { EventBus, TypedEvent, Unsubscribe } from "../../domain/ports/eventBus";

/** Delivers each event to every listener, in the order they subscribed, synchronously. */
export class SimpleEventBus<E extends TypedEvent> implements EventBus<E> {
  private readonly listeners = new Set<(event: E) => void>();

  publish(event: E): void {
    for (const listener of [...this.listeners]) listener(event);
  }

  subscribe(listener: (event: E) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
