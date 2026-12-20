import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import type { ActionModel, DebugModel } from "../view/viewModel";
import { money } from "../view/words";

/**
 * One thing debug mode offers a tester, such as adding gold: an action drawn from the campaign as it is now.
 * A new tool is a new entry in the list the composition root hands over; nothing that shows them changes.
 */
export type DebugTool = (state: CampaignState, context: CampaignContext) => ActionModel;

/** The amounts of the theme's currency debug mode adds at a click: enough for one purchase, and enough for everything. */
export const SMALL_GRANT = 100;
export const LARGE_GRANT = 1000;

/** Adds a fixed amount of the theme's currency. */
export function addFunds(amount: number): DebugTool {
  return (_state, context) => ({ label: `+${money(amount, context)}`, intent: { type: "grantFunds", amount }, enabled: true, reason: null });
}

/** What debug mode offers today. */
export const STANDARD_DEBUG_TOOLS: readonly DebugTool[] = [addFunds(SMALL_GRANT), addFunds(LARGE_GRANT)];

/** The debug panel's model, or null when the player has no debug tools. */
export function debugModel(tools: readonly DebugTool[], state: CampaignState, context: CampaignContext): DebugModel | null {
  if (tools.length === 0) return null;
  return { heading: "Debug", actions: tools.map((tool) => tool(state, context)) };
}
