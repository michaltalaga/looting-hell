import type { ActionModel, PastMomentModel } from "../viewModel";
import type { EndByHandModel } from "./endByHandModel";
import type { TacticalIntent } from "./tacticalIntent";

/** Walking about freely, in a fight, or done. */
export type BattlePhase = "walking" | "fighting" | "over";

export type PastTurnModel = PastMomentModel<TacticalIntent>;

/** The way back to earlier moments of the battle: before each of the player's orders and turns that led to how it stands. */
export interface BattleHistoryModel {
  readonly heading: string;
  /** The way back from having just gone back; null after anything else. */
  readonly undo: PastTurnModel | null;
  /** The rounds the player has acted in, and the times they walked about freely between fights, the latest first, each with its turns or orders, the latest first. */
  readonly rounds: readonly { readonly label: string; readonly moments: readonly PastTurnModel[] }[];
  /** As the band came in; null until something has happened since. */
  readonly beginning: PastTurnModel | null;
}

/** Where a fighter is in the battle. */
export type FighterStanding = "unaware" | "alarmed" | "reading" | "lettingBy" | "waiting" | "underWay" | "ready" | "acting" | "ordered" | "spent" | "down" | "stood" | "fled";

/** A weapon somebody carries, as the panels show it. */
export interface CarriedWeapon {
  readonly id: string;
  readonly name: string;
}

/** One of the player's fighters, or of the enemies they see, as the panels show it. */
export interface TacticalFighterCard {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  /** The weapons it carries, that of its right hand first. */
  readonly weapons: readonly CarriedWeapon[];
  readonly woundsLeft: number;
  readonly wounds: number;
  readonly standing: FighterStanding;
  readonly status: string;
  readonly chosen: boolean;
  /** What clicking the card does, or null when it does nothing now. */
  readonly intent: TacticalIntent | null;
}

export type TacticalAction = ActionModel<TacticalIntent>;

export interface TacticalBanner {
  readonly title: string;
  readonly detail: string;
  readonly won: boolean;
  readonly leave: TacticalAction;
  /** Back to the player's last turn, or null where going back isn't offered. */
  readonly goBack: TacticalAction | null;
}

export interface TacticalViewModel {
  readonly phase: BattlePhase;
  /** What the battle is called. */
  readonly title: string;
  readonly heading: string;
  /** Whose turn it is, in a line. */
  readonly turn: string;
  readonly yourTurn: boolean;
  readonly fighters: readonly TacticalFighterCard[];
  /** Picks the whole band at once, while it walks about freely; null while it doesn't. */
  readonly pickEverybody: TacticalAction | null;
  /** The enemies in sight, who can't be picked, and how many they are, in a line. */
  readonly enemies: readonly TacticalFighterCard[];
  readonly enemiesLabel: string;
  /** The actions of the moment, such as ending an activation. */
  readonly actions: readonly TacticalAction[];
  readonly retreat: TacticalAction | null;
  /** Ends the battle won, once nobody of the enemy is left or the one the band came for is dead; null until then. */
  readonly finish: TacticalAction | null;
  /** How the battle is to end, for a player who may end it as they like; null for anyone else. */
  readonly endByHand: EndByHandModel | null;
  /** What, or whom, the player has come for and is to do about it now, in a line; null in a battle that is only won by beating the enemy, and once they are beaten or it is over. */
  readonly goal: string | null;
  /** What the player's fighters have on them to sell, in a word or two; null while they have nothing, and once the battle is over. */
  readonly carried: string | null;
  readonly hint: string;
  readonly notice: string | null;
  /** The last thing worth telling, such as what a strike did or who noticed whom, in a line; null before the first. */
  readonly newsLine: string | null;
  readonly banner: TacticalBanner | null;
  /** The way back to earlier moments of the battle, or null where it isn't offered. */
  readonly history: BattleHistoryModel | null;
}
