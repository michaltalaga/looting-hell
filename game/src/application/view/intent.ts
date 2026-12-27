import type { Command } from "../commands/command";

/**
 * What a player asks for through any view. Most intents are commands as they are;
 * fighting, going back and leaving for the main menu need the controller's help.
 */
export type Intent =
  | Exclude<Command, { type: "joinBattle" | "recordBattle" | "goBack" | "updateFighters" }>
  | { readonly type: "fight" }
  // Fight the battle turn by turn on the hex board, setting the fighters down by hand.
  | { readonly type: "fightOnBoard" }
  // Back to how the campaign stood after one of its steps.
  | { readonly type: "goBack"; readonly to: number }
  // The battle joined at a step once more, on the hex board: the same team, battlefield, enemies and dice.
  | { readonly type: "fightAgain"; readonly step: number }
  // The statistics of a battle, by the step it was recorded in, of the last one, or of the whole campaign.
  | { readonly type: "showStatistics"; readonly of: number | "last" | "campaign" }
  | { readonly type: "closeStatistics" }
  // All there is to know of the battle just fought.
  | { readonly type: "showDetails" }
  | { readonly type: "closeDetails" }
  | { readonly type: "toMainMenu" }
  | { readonly type: "dismissNotice" };
