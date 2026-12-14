import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { Intent } from "./intent";
import type { StrategicViewModel } from "./viewModel";

/**
 * The presentation interface for the game between fights. A DOM screen, a headless
 * recorder for tests, or anything else can provide it.
 */
export interface StrategicView {
  render(model: StrategicViewModel): void;
  onIntent(listener: (intent: Intent) => void): Unsubscribe;
}
