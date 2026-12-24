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
  /** Their fighter type, by id: what they are drawn as. */
  readonly recruitId: string;
  readonly name: string;
  /** What they are paid, in camp and on a mission. */
  readonly wage: string;
  /** The fighter as a small painted figure, in their type's look. */
  readonly figure: FigureModel;
  /** Whether they are hurt, and miss battles until they mend. */
  readonly recovering: boolean;
  /** Whether they wait for wages the band couldn't pay. */
  readonly owed: boolean;
  /** How far they have come, such as "Level 2". */
  readonly level: string;
  /** What is wrong with them: what they are recovering from first, then what stays with them. */
  readonly wounds: readonly string[];
  readonly detail: string;
  readonly badge: BadgeModel | null;
  readonly action: ActionModel | null;
}

export type ImprovementStatus = "unbuilt" | "built" | "complete" | "locked" | "dormant" | "building";

export interface ImprovementCardModel {
  readonly improvementId: string;
  readonly name: string;
  readonly kindName: string;
  /** Whether every warband may raise it, or only this one. */
  readonly origin: string;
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

/** A kind of fighter to hire: the button, and what they will be paid. */
export interface HireModel {
  readonly action: ActionModel;
  readonly wage: string;
}

/** One group of a mission's guards, as a scout counted them. */
export interface GuardGroupModel {
  readonly name: string;
  readonly count: number;
}

/** A mission on offer: what it pays and who guards it, as much as is known. */
export interface MissionCardModel {
  readonly missionId: string;
  readonly name: string;
  readonly description: string;
  /** What it pays on success, roughly: "25–40 gold", a relic's name. */
  readonly reward: readonly string[];
  /** Who guards it: a rough word from the road, or a scout's count. */
  readonly guards: string;
  /** Each group of guards, once scouted; null while only a rough word is known. */
  readonly guardGroups: readonly GuardGroupModel[] | null;
  readonly intel: BadgeModel;
  /** Whether it is the mission the warband is getting ready for. */
  readonly chosen: boolean;
  readonly action: ActionModel;
}

export interface CampScreenModel {
  readonly kind: "camp";
  /** The warband's type, by id: its camp is drawn from the art made for it. */
  readonly warbandType: string;
  readonly homeName: string;
  readonly tagline: string;
  readonly legend: readonly BadgeModel[];
  readonly rosterHeading: string;
  /** How many are in the band, of how many it may keep. */
  readonly bandLabel: string;
  /** Places left for hires. */
  readonly freePlaces: number;
  readonly roster: readonly RosterRowModel[];
  readonly hires: readonly HireModel[];
  readonly improvements: readonly ImprovementCardModel[];
  readonly capacityLabel: string | null;
  readonly ledger: LedgerModel;
  readonly stash: readonly { readonly name: string; readonly amount: string }[];
  readonly missionsHeading: string;
  /** Missions are always on offer; picking one goes to the muster. */
  readonly missions: readonly MissionCardModel[];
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

/** What a mission will cost with the fighters chosen, against what it pays. */
export interface MissionCostModel {
  readonly lines: readonly { readonly label: string; readonly amount: string }[];
  readonly totalLabel: string;
  readonly total: string;
  readonly rewardLabel: string;
  readonly reward: string;
}

export interface MusterScreenModel {
  readonly kind: "muster";
  readonly heading: string;
  /** The mission they go on, or null in a game saved before missions with none on offer. */
  readonly mission: MissionCardModel | null;
  readonly costs: MissionCostModel;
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
  /** The mission fought for, by name. */
  readonly mission: string | null;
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
