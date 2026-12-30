import type { CampaignState } from "../../domain/model/campaign";
import { deathlessRun } from "../../domain/model/deathless";
import type { CampaignContext } from "../campaignContext";
import { isDrolleryNow } from "../drolleries/drolleries";
import type { TallyModel } from "../view/tallyModel";

/** The drollery that puts the board up. */
const WITHOUT_A_DEATH = "missions-without-a-death";

/** For how many missions nobody has died; null while nobody keeps count of it. */
export function tallyModel(state: CampaignState, context: CampaignContext): TallyModel | null {
  if (!isDrolleryNow(WITHOUT_A_DEATH, state, context)) return null;
  const { now, best } = deathlessRun(state.warband);
  return { counts: "Missions without a death", count: now, best: `Best so far: ${best}` };
}
