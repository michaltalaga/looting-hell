import type { BattleOutcome } from "../../domain/model/aftermath";
import type { FigureModel } from "../figures";
import type { Intent } from "../view/intent";
import type { ActionModel } from "../view/viewModel";

/** One of the numbers a campaign or a battle comes to. */
export interface TallyModel {
  readonly label: string;
  readonly value: string;
  /** What more there is to say of it, such as how many of the attacks hit. */
  readonly note: string | null;
}

/** Whoever dealt the most damage. */
export interface ChampionModel {
  readonly title: string;
  readonly name: string;
  readonly recruitId: string;
  readonly lastingInjuries: readonly string[];
  /** The fighter as a small painted figure, where no picture of them can be taken. */
  readonly figure: FigureModel;
  readonly damage: string;
  /** What else they did, if anything. */
  readonly detail: string | null;
}

/** One fighter among those who fought, by the damage they dealt. */
export interface DeedsRowModel {
  readonly fighterId: string;
  readonly name: string;
  readonly damage: number;
  /** How much of the most anyone dealt, from 0 to 1. */
  readonly share: number;
  readonly detail: string;
}

/** Something bought, or gold gained or spent: what, and how much gold. */
export interface SumRowModel {
  readonly label: string;
  readonly detail: string;
  readonly amount: string;
}

/** What a battle, or the whole campaign, comes to in numbers. */
export interface StatisticsSheetModel {
  readonly title: string;
  readonly subtitle: string;
  readonly tallies: readonly TallyModel[];
  /** Null where nobody dealt any. */
  readonly champion: ChampionModel | null;
  /** Everyone who fought where blows were noted, whoever dealt the most first. */
  readonly fighters: readonly DeedsRowModel[];
  /** What was bought, and where the gold came from and went; none for a battle. */
  readonly purchases: readonly SumRowModel[];
  readonly funds: readonly SumRowModel[];
  /** What the numbers leave out, if anything. */
  readonly note: string | null;
}

/** A battle to see the statistics of, or the whole campaign. */
export interface StatisticsChoiceModel {
  readonly label: string;
  readonly detail: string;
  readonly outcome: BattleOutcome | null;
  readonly isShown: boolean;
  readonly intent: Intent;
}

/** The campaign's statistics, laid over the screen. */
export interface StatisticsModel {
  readonly heading: string;
  /** The warband's type, by id: what its fighters are drawn as. */
  readonly warbandType: string;
  readonly choices: readonly StatisticsChoiceModel[];
  /** Null while they are being worked out. */
  readonly sheet: StatisticsSheetModel | null;
  readonly close: ActionModel;
}
