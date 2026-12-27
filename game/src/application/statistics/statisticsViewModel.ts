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

/** One fighter among those who fought. */
export interface DeedsRowModel {
  readonly fighterId: string;
  readonly name: string;
  /** The damage they dealt, and how much of the most anyone dealt that is, from 0 to 1; null where nobody noted it. */
  readonly dealt: { readonly amount: string; readonly share: number } | null;
  /** What else they did and what they learnt, a line each. */
  readonly details: readonly string[];
  /** Who felled them and what came of it; null for one who stood, and for a whole campaign. */
  readonly fell: string | null;
}

/** One line of a part of the statistics, such as gold spent on something: what, and how much. */
export interface SumRowModel {
  readonly label: string;
  readonly detail: string;
  readonly amount: string;
}

export interface StatisticsPartModel {
  readonly label: string;
  readonly rows: readonly SumRowModel[];
}

/** What a battle, or the whole campaign, comes to in numbers. */
export interface StatisticsSheetModel {
  readonly title: string;
  readonly subtitle: string;
  readonly tallies: readonly TallyModel[];
  /** Null where nobody dealt any. */
  readonly champion: ChampionModel | null;
  readonly fightersLabel: string;
  /** Everyone there is something to tell of, whoever dealt the most first. */
  readonly fighters: readonly DeedsRowModel[];
  /** What there is besides, such as what a battle brought, or where a campaign's gold came from and went. */
  readonly parts: readonly StatisticsPartModel[];
  /** Whether one part is read at a time, the rest folded away: a campaign has much to tell, a battle can be seen whole. */
  readonly folds: boolean;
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
  /** None where a single battle is shown on its own. */
  readonly choices: readonly StatisticsChoiceModel[];
  /** Null while they are being worked out. */
  readonly sheet: StatisticsSheetModel | null;
  readonly close: ActionModel;
}
