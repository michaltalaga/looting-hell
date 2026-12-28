import type { Unsubscribe } from "../../domain/ports/eventBus";

/** Tells whoever shows something that it is another than it was. */
export class Changes {
  private readonly listeners = new Set<() => void>();

  /** Calls after every change, until it is told to stop. */
  readonly listen = (changed: () => void): Unsubscribe => {
    this.listeners.add(changed);
    return () => this.listeners.delete(changed);
  };

  readonly tell = (): void => {
    for (const listener of [...this.listeners]) listener();
  };
}
