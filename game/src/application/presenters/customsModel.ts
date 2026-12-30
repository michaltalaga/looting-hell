import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { isDrolleryNow } from "../drolleries/drolleries";
import type { CustomsModel } from "../view/awaitingModel";

/** Whoever of Hell's customs asks the band on its way home whether it has anything to declare; null where nobody does. */
export function customsModel(state: CampaignState, context: CampaignContext): CustomsModel | null {
  const { customs, clients = [] } = context.theme;
  if (!customs || !isDrolleryNow(customs.drollery, state, context)) return null;
  const officer = clients.find(({ id }) => id === customs.officer);
  return officer ? { villagerId: officer.id, name: officer.name, trade: officer.trade, waits: customs.waits, asks: customs.asks, verdict: customs.stamps } : null;
}
