import type { Command } from "../commands/command";

/**
 * What a player asks for through any view. Most intents are commands as they are;
 * fighting and leaving for the list of games need the controller's help.
 */
export type Intent =
  | Exclude<Command, { type: "recordBattle" }>
  | { readonly type: "fight" }
  // Fight the battle turn by turn on the hex board, setting the fighters down by hand.
  | { readonly type: "fightOnBoard" }
  | { readonly type: "toGames" }
  | { readonly type: "dismissNotice" };
