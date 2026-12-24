import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import type { DebugTool } from "../debug/debugTools";
import { debugModel } from "../debug/debugTools";
import { aftermathModel } from "./aftermathModel";
import { boardModel } from "./boardModel";
import { campModel } from "./campModel";
import { headerModel } from "./headerModel";
import { musterModel } from "./musterModel";
import type { ScreenModel, StrategicViewModel } from "./viewModel";

export interface ViewStatus {
  readonly notice: string | null;
  readonly busy: boolean;
}

/** Everything a view needs to draw the current moment of the campaign, with debug mode's tools when the player has any. */
export function strategicViewModel(state: CampaignState, context: CampaignContext, status: ViewStatus, debugTools: readonly DebugTool[] = []): StrategicViewModel {
  return {
    header: headerModel(state, context),
    screen: screenModel(state, context, status.busy),
    notice: status.notice,
    busy: status.busy,
    uiKit: state.warband.typeId,
    debug: debugModel(debugTools, state, context),
  };
}

function screenModel(state: CampaignState, context: CampaignContext, busy: boolean): ScreenModel {
  switch (state.phase) {
    case "camp":
      return campModel(state, context);
    case "board":
      return boardModel(state, context);
    case "muster":
      return musterModel(state, context, busy);
    case "aftermath":
      return aftermathModel(state, context);
  }
}
