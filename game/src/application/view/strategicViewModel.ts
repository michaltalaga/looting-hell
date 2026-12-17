import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { warbandTypeOf } from "../campaignContext";
import { aftermathModel } from "./aftermathModel";
import { campModel } from "./campModel";
import { headerModel } from "./headerModel";
import { musterModel } from "./musterModel";
import type { ScreenModel, StrategicViewModel } from "./viewModel";

export interface ViewStatus {
  readonly notice: string | null;
  readonly busy: boolean;
}

/** Everything a view needs to draw the current moment of the campaign. */
export function strategicViewModel(state: CampaignState, context: CampaignContext, status: ViewStatus): StrategicViewModel {
  return {
    header: headerModel(state, context),
    screen: screenModel(state, context, status.busy),
    notice: status.notice,
    busy: status.busy,
    artTheme: warbandTypeOf(context, state.warband.typeId).artTheme ?? null,
  };
}

function screenModel(state: CampaignState, context: CampaignContext, busy: boolean): ScreenModel {
  switch (state.phase) {
    case "camp":
      return campModel(state, context);
    case "muster":
      return musterModel(state, context, busy);
    case "aftermath":
      return aftermathModel(state, context);
  }
}
