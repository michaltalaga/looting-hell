import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { Intent } from "./intent";
import type { StrategicViewModel } from "./viewModel";

/**
 * The presentation interface for the game between fights. A DOM screen, a headless
 * recorder for tests, or anything else can provide it.
 */
export interface StrategicView {
  render(model: StrategicViewModel): void;
  /** Shows those picked for a mission set out for it, before their battle opens. Resolves once that has been seen, or at once where there is nothing to see. */
  setOut(): Promise<void>;
  onIntent(listener: (intent: Intent) => void): Unsubscribe;
}
