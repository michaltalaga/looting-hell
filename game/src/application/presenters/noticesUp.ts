import type { CampaignState } from "../../domain/model/campaign";
import type { PermitDefinition } from "../../domain/model/permit";
import { partsOf } from "../../domain/model/permit";
import { keeps } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import { isDrolleryNow } from "../drolleries/drolleries";
import type { NoticeModel } from "../view/noticeModel";

/** The notices at the gate of Hell now: one for each permit, but for those that wait for a drollery. */
export function noticesUp(state: CampaignState, context: CampaignContext): readonly NoticeModel[] {
  const isUp = ({ notice: { drollery } }: PermitDefinition) => drollery === undefined || isDrolleryNow(drollery, state, context);
  return (context.theme.permits ?? []).filter(isUp).map(({ id, notice: { heading, text } }) => ({
    id,
    heading,
    text,
    papers: partsOf(id, context.theme.loot).map((loot) => ({ name: loot.permit?.as ?? loot.name, isHad: keeps(state.warband, loot.id) })),
  }));
}
