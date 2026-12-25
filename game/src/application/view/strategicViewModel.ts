import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import type { DebugTool } from "../debug/debugTools";
import { debugModel } from "../debug/debugTools";
import type { FighterStatus } from "../debug/fighterStatuses";
import { aftermathModel } from "./aftermathModel";
import { boardModel } from "./boardModel";
import { campModel } from "./campModel";
import { fundsModel } from "./fundsModel";
import { musterModel } from "./musterModel";
import type { ActionModel, HistoryModel, ScreenModel, StatisticsModel, StrategicViewModel } from "./viewModel";

export interface ViewStatus {
  readonly notice: string | null;
  readonly busy: boolean;
}

const TO_MAIN_MENU: ActionModel = { label: "Main menu", intent: { type: "toMainMenu" }, enabled: true, reason: null };

/** What is offered beside the game for testing it. */
export interface TestingAids {
  /** Debug mode's tools, when the player has any. */
  readonly debugTools?: readonly DebugTool[];
  /** The statuses the player may give a fighter in camp by hand, if any. */
  readonly statuses?: readonly FighterStatus[];
  /** The way back to earlier moments, where it is offered. */
  readonly history?: HistoryModel | null;
}

/** Everything a view needs to draw the current moment of the campaign. */
export function strategicViewModel(state: CampaignState, context: CampaignContext, status: ViewStatus, { debugTools = [], statuses = [], history = null }: TestingAids = {}, statistics: StatisticsModel | null = null): StrategicViewModel {
  return {
    screen: screenModel(state, context, status.busy, statuses),
    funds: fundsModel(state, context),
    toMainMenu: TO_MAIN_MENU,
    notice: status.notice,
    busy: status.busy,
    uiKit: state.warband.typeId,
    debug: debugModel(debugTools, state, context),
    history,
    statistics,
  };
}

function screenModel(state: CampaignState, context: CampaignContext, busy: boolean, statuses: readonly FighterStatus[]): ScreenModel {
  switch (state.phase) {
    case "camp":
      return campModel(state, context, statuses);
    case "board":
      return boardModel(state, context);
    case "muster":
      return musterModel(state, context, busy);
    case "aftermath":
      return aftermathModel(state, context);
  }
}
