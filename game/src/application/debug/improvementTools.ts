import type { CampaignState } from "../../domain/model/campaign";
import type { ImprovementDefinition } from "../../domain/model/home";
import type { CampaignContext } from "../campaignContext";
import { homeRulesOf } from "../campaignContext";
import type { ActionModel } from "../view/viewModel";

/**
 * One thing whoever makes the game may do to an improvement on its card, such as have it gone; null where there is nothing to do.
 * A new tool is a new entry in the list the composition root hands over.
 */
export type ImprovementTool = (improvement: ImprovementDefinition, state: CampaignState, context: CampaignContext) => ActionModel | null;

/** Has it gone without selling it, from the first click: going back undoes it. */
const remove: ImprovementTool = ({ id: improvementId }, state, context) => homeRulesOf(context, state).level(state.home, improvementId) > 0 ? { label: "Remove", intent: { type: "removeImprovement", improvementId }, enabled: true, reason: null } : null;

/** What is offered today. */
export const IMPROVEMENT_TOOLS: readonly ImprovementTool[] = [remove];
