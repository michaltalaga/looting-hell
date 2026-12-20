import type { BattleOutcome } from "../../domain/model/aftermath";
import type { FigureModel } from "../figures";
import type { Intent } from "./intent";

/** Plain, display-ready data. Views draw it and send intents back; they decide nothing. */
export type Tone = "plain" | "muted" | "gold" | "ember" | "green";

export interface BadgeModel {
  readonly text: string;
  readonly tone: Tone;
}

export interface ActionModel {
  readonly label: string;
  readonly intent: Intent;
  readonly enabled: boolean;
  /** Why it is disabled, when it is. */
  readonly reason: string | null;
}

export interface StepModel {
  readonly label: string;
  readonly status: "done" | "current" | "upcoming";
  readonly intent: Intent | null;
}

export interface HeaderModel {
  readonly warbandName: string;
  readonly summary: string;
  readonly fundsLabel: string;
  readonly fundsNote: string;
  readonly steps: readonly StepModel[];
}

export interface RosterRowModel {
  readonly fighterId: string;
  readonly name: string;
  /** The fighter as a small painted figure, in their type's look. */
  readonly figure: FigureModel;
  /** Whether they are hurt, and miss battles until they mend. */
  readonly recovering: boolean;
  readonly detail: string;
  readonly badge: BadgeModel | null;
  readonly action: ActionModel | null;
}

export type ImprovementStatus = "unbuilt" | "built" | "complete" | "locked" | "dormant";

export interface ImprovementCardModel {
  readonly improvementId: string;
  readonly name: string;
  readonly kindName: string;
  readonly status: ImprovementStatus;
  readonly level: number;
  readonly maxLevel: number;
  readonly levelLabel: string;
  readonly tags: readonly BadgeModel[];
  readonly summary: string;
  readonly next: string | null;
  readonly upkeepLabel: string;
  readonly action: ActionModel | null;
}

export interface LedgerRowModel {
  readonly label: string;
  readonly amount: string;
  readonly tone: Tone;
}

export interface LedgerModel {
  readonly heading: string;
  readonly rows: readonly LedgerRowModel[];
  readonly totalLabel: string;
  readonly total: string;
  readonly note: string;
}

export interface CampScreenModel {
  readonly kind: "camp";
  /** The warband's type, by id: its camp is drawn from the art made for it. */
  readonly warbandType: string;
  readonly homeName: string;
  readonly tagline: string;
  readonly legend: readonly BadgeModel[];
  readonly rosterHeading: string;
  readonly placesLabel: string;
  /** Places in the band no fighter takes yet. */
  readonly freePlaces: number;
  readonly roster: readonly RosterRowModel[];
  readonly hires: readonly ActionModel[];
  readonly improvements: readonly ImprovementCardModel[];
  readonly capacityLabel: string | null;
  readonly ledger: LedgerModel;
  readonly stash: readonly { readonly name: string; readonly amount: string }[];
  readonly toMuster: ActionModel;
  /** Leaves for the list of the player's games. */
  readonly toGames: ActionModel;
}

export interface MusterChoiceModel {
  readonly fighterId: string;
  readonly name: string;
  readonly detail: string;
  readonly checked: boolean;
  readonly enabled: boolean;
  readonly note: string | null;
  readonly intent: Intent;
}

export interface RosterTableRowModel {
  readonly fighterId: string;
  readonly name: string;
  readonly values: readonly { readonly text: string; readonly boosted: boolean }[];
  readonly gear: readonly { readonly name: string; readonly fromHome: string | null }[];
}

export interface AbilityCardModel {
  readonly name: string;
  readonly rule: string;
  readonly source: string;
}

export interface MusterScreenModel {
  readonly kind: "muster";
  readonly heading: string;
  readonly countLabel: string;
  readonly choices: readonly MusterChoiceModel[];
  readonly applied: readonly string[];
  readonly statHeaders: readonly string[];
  readonly rows: readonly RosterTableRowModel[];
  readonly abilities: readonly AbilityCardModel[];
  /** Fights a quick simulated battle. */
  readonly fight: ActionModel;
  /** Leads the fighters into a turn-based battle on the hex board. */
  readonly fightOnBoard: ActionModel;
  readonly back: ActionModel;
}

export interface AftermathFighterRowModel {
  readonly fighterId: string;
  readonly name: string;
  readonly takenOut: string;
  readonly injury: string;
  readonly experience: string;
  readonly result: string;
  readonly tone: Tone;
}

export interface AftermathScreenModel {
  readonly kind: "aftermath";
  readonly title: string;
  readonly outcome: BattleOutcome;
  readonly summary: string;
  readonly facts: readonly { readonly label: string; readonly value: string }[];
  readonly abilities: readonly { readonly name: string; readonly when: string }[];
  readonly underdog: { readonly amount: string; readonly text: string } | null;
  readonly fighters: readonly AftermathFighterRowModel[];
  readonly loot: readonly { readonly name: string; readonly detail: string; readonly amount: string }[];
  readonly totalLabel: string;
  readonly total: string;
  readonly upkeepNote: string;
  readonly continue: ActionModel;
}

export type ScreenModel = CampScreenModel | MusterScreenModel | AftermathScreenModel;

/** Tools for testing the game, such as adding gold, offered only to a player allowed to debug. */
export interface DebugModel {
  readonly heading: string;
  readonly actions: readonly ActionModel[];
}

export interface StrategicViewModel {
  readonly header: HeaderModel;
  readonly screen: ScreenModel;
  readonly notice: string | null;
  readonly busy: boolean;
  /** The warband whose UI kit the screens wear, by its type's id; a piece it has no kit for keeps the game's own look. */
  readonly uiKit: string;
  /** Debug mode's tools, or null for a player not allowed them. */
  readonly debug: DebugModel | null;
}
