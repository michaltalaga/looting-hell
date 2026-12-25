import type { CampaignStore } from "../domain/ports/campaignStore";
import type { EventBus, Unsubscribe } from "../domain/ports/eventBus";
import { onEvent } from "../domain/ports/eventBus";
import type { SessionEvent } from "./campaignSession";

/** Saves the campaign whenever its state changes. */
export function startAutosave(bus: EventBus<SessionEvent>, store: CampaignStore): Unsubscribe {
  return onEvent(bus, "stateChanged", (event) => store.save(event.state, event.step));
}
