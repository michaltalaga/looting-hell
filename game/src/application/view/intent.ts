/**
 * What a player asks for through any view. Most intents are commands to the campaign as they are;
 * fighting, going back, looking something up and leaving for the main menu are not.
 */
export type Intent =
  | { readonly type: "hire"; readonly recruitId: string }
  | { readonly type: "heal" | "toggleMuster"; readonly fighterId: string }
  // Builds an improvement or takes it a level up; pulls it down for what is left of it; or, for whoever makes the game, has it gone as if it had never been.
  | { readonly type: "raise" | "tearDown" | "removeImprovement"; readonly improvementId: string }
  | { readonly type: "goTo"; readonly phase: "camp" | "board" | "map" }
  | { readonly type: "chooseMission"; readonly missionId: string }
  // Opens the way down to a level of hell with the relic it takes.
  | { readonly type: "openWay"; readonly levelId: string }
  // Leaves the field of the battle just fought for the camp.
  | { readonly type: "enterCamp" }
  | { readonly type: "grantFunds"; readonly amount: number }
  // Every status a fighter is to have from now on, or every milestone of the band's, and no other.
  | { readonly type: "setStatuses"; readonly fighterId: string; readonly statusIds: readonly string[] }
  | { readonly type: "setMilestones"; readonly milestoneIds: readonly string[] }
  | { readonly type: "keepMoment"; readonly name: string }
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

/** Told what the player asks for. */
export type Emit = (intent: Intent) => void;
