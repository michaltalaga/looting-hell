import type { Intent } from "../../application/view/intent";
import type { StrategicView } from "../../application/view/strategicView";
import type { StrategicViewModel } from "../../application/view/viewModel";
import type { Unsubscribe } from "../../domain/ports/eventBus";

/**
 * A view with no graphics: it keeps the last model it was given and lets code act
 * as the player. For tests, scripts and the server.
 */
export class HeadlessStrategicView implements StrategicView {
  private readonly listeners = new Set<(intent: Intent) => void>();
  private models: StrategicViewModel[] = [];

  get last(): StrategicViewModel {
    const model = this.models.at(-1);
    if (!model) throw new Error("Nothing has been rendered yet");
    return model;
  }

  get renderCount(): number {
    return this.models.length;
  }

  render(model: StrategicViewModel): void {
    this.models.push(model);
  }

  setOut(): Promise<void> {
    return Promise.resolve();
  }

  onIntent(listener: (intent: Intent) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Acts as the player would. */
  perform(intent: Intent): void {
    for (const listener of [...this.listeners]) listener(intent);
  }
}
