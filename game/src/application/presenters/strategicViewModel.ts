import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import type { DebugTool } from "../debug/debugTools";
import { debugModel } from "../debug/debugTools";
import type { MilestoneKind } from "../debug/milestones";
import { openingFight } from "../queries";
import type { StatisticsModel } from "../view/statisticsViewModel";
import type { HistoryModel, ScreenModel, StrategicViewModel } from "../view/viewModel";
import { aftermathModel } from "./aftermathModel";
import { boardModel } from "./boardModel";
import type { CampAids } from "./campModel";
import { campModel } from "./campModel";
import { fundsModel } from "./fundsModel";
import { mapModel } from "./mapModel";
import { musterModel } from "./musterModel";

export interface ViewStatus {
  readonly notice: string | null;
  readonly busy: boolean;
  /** Whether the details of the battle just fought lie open. */
  readonly detailsOpen?: boolean;
}

/** What is offered beside the game for testing it. */
export interface TestingAids extends CampAids {
  /** Debug mode's tools, when the player has any. */
  readonly debugTools?: readonly DebugTool[];
  /** What the player may give the band and take from it by hand, such as relics, if anything. */
  readonly milestones?: readonly MilestoneKind[];
  /** The way back to earlier moments, where it is offered. */
  readonly history?: HistoryModel | null;
}

/** Everything a view needs to draw the current moment of the campaign. */
export function strategicViewModel(state: CampaignState, context: CampaignContext, status: ViewStatus, { debugTools = [], milestones = [], history = null, ...campAids }: TestingAids = {}, statistics: StatisticsModel | null = null): StrategicViewModel {
  return {
    screen: screenModel(state, context, status, campAids),
    funds: fundsModel(state, context),
    notice: status.notice,
    busy: status.busy,
    uiKit: state.warband.typeId,
    debug: debugModel(debugTools, milestones, state, context),
    history,
    statistics,
  };
}

function screenModel(state: CampaignState, context: CampaignContext, { busy, detailsOpen }: ViewStatus, campAids: CampAids): ScreenModel {
  switch (state.phase) {
    case "camp":
      return campModel(state, context, campAids);
    case "board":
      return boardModel(state, context);
    case "map":
      return mapModel(state, context);
    case "muster": {
      const opening = openingFight(context, state);
      return opening ? { kind: "opening", place: opening.name, premise: opening.premise ?? null } : musterModel(state, context, busy);
    }
    case "aftermath":
      return aftermathModel(state, context, detailsOpen);
  }
}
