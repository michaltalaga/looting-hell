import type { Command } from "../commands/command";

/**
 * What a player asks for through any view. Most intents are commands as they are;
 * fighting and starting over need the controller's help.
 */
export type Intent =
  | Exclude<Command, { type: "recordBattle" }>
  | { readonly type: "fight" }
  | { readonly type: "newCampaign" }
  | { readonly type: "dismissNotice" };
