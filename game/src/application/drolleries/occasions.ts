import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";

/** When there may be something to see of a drollery, which names it in the content (`needs`, `suits`). A new one is a new entry in the list of them. */
export interface Occasion {
  readonly id: string;
  /** What there has to be, for an admin, as in "Needs …". */
  readonly name: string;
  readonly isNow: (state: CampaignState, context: CampaignContext) => boolean;
}

/** Somebody of the band lies in the cemetery. */
const GRAVE: Occasion = { id: "grave", name: "a grave", isNow: ({ warband }) => (warband.dead ?? []).length > 0 };

/** Every occasion there is today. */
export const OCCASIONS: readonly Occasion[] = [GRAVE];
