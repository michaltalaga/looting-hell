import { updateFighterAftermath } from "../../../domain/model/aftermath";
import { findFighter, replaceFighter } from "../../../domain/model/warband";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";

export interface UnderdogTuning {
  /** The smallest rating gap that earns a bonus. */
  readonly minimumGap: number;
  /** Rating points of gap per unit of currency. */
  readonly ratingPerFund: number;
  readonly maximumFunds: number;
  /** Extra experience for each surviving fighter who fought. */
  readonly experience: number;
}

export const STANDARD_UNDERDOG: UnderdogTuning = {
  minimumGap: 20,
  ratingPerFund: 2,
  maximumFunds: 40,
  experience: 1,
};

/** The weaker warband takes bigger rewards: extra funds and experience. */
export class UnderdogStep implements PostBattleStep {
  readonly id = "underdog";

  private readonly tuning: UnderdogTuning;

  constructor(tuning: UnderdogTuning) {
    this.tuning = tuning;
  }

  apply(context: PostBattleContext): PostBattleContext {
    const gap = this.ratingGap(context);
    if (gap < this.tuning.minimumGap) return context;
    const funds = Math.min(this.tuning.maximumFunds, Math.floor(gap / this.tuning.ratingPerFund));
    const withExperience = this.giveExperience(context);
    return {
      ...withExperience,
      funds: withExperience.funds + funds,
      aftermath: {
        ...withExperience.aftermath,
        underdog: { ratingGap: gap, funds, experience: this.tuning.experience },
        fundsGained: withExperience.aftermath.fundsGained + funds,
      },
    };
  }

  private ratingGap(context: PostBattleContext): number {
    const own = context.report.participants.find((p) => p.warbandId === context.warband.id);
    const strongestRival = Math.max(
      0,
      ...context.report.participants.filter((p) => p.warbandId !== context.warband.id).map((p) => p.rating),
    );
    return own ? strongestRival - own.rating : 0;
  }

  private giveExperience(context: PostBattleContext): PostBattleContext {
    const fought = context.report.fighters.filter((r) => r.warbandId === context.warband.id);
    return fought.reduce((current, result) => {
      const fighter = findFighter(current.warband, result.fighterId);
      if (!fighter) return current;
      return {
        ...current,
        warband: replaceFighter(current.warband, {
          ...fighter,
          experience: fighter.experience + this.tuning.experience,
        }),
        aftermath: updateFighterAftermath(current.aftermath, fighter.id, (entry) => ({
          ...entry,
          experienceGained: entry.experienceGained + this.tuning.experience,
        })),
      };
    }, context);
  }
}
