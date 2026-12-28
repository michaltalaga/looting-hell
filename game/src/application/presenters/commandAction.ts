import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import type { Command } from "../commands/command";
import { handle, STANDARD_COMMAND_HANDLERS } from "../commands/handlers";
import type { Intent } from "../view/intent";
import type { ActionModel } from "../view/viewModel";
import { describeRefusal } from "./words";

/** Whether something can be done now, and why not when it can't. */
export type Leave = Pick<ActionModel, "enabled" | "reason">;

/**
 * Whether a command would go ahead as things stand, asked of the command itself: so what a button offers and what a click
 * does never differ.
 */
export function leaveFor(command: Command, state: CampaignState, context: CampaignContext): Leave {
  const outcome = handle(STANDARD_COMMAND_HANDLERS, state, command, context);
  return outcome.ok ? { enabled: true, reason: null } : { enabled: false, reason: describeRefusal(outcome.refusal, state, context) };
}

/** A button that gives a command. */
export function commandAction(label: string, command: Extract<Intent, Command>, state: CampaignState, context: CampaignContext): ActionModel {
  return { label, intent: command, ...leaveFor(command, state, context) };
}
