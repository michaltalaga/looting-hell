import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";
import { giveExperience } from "./experienceStep";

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
    const { experience } = this.tuning;
    const funds = Math.min(this.tuning.maximumFunds, Math.floor(gap / this.tuning.ratingPerFund));
    const fought = context.report.fighters.filter((r) => r.warbandId === context.campaign.warband.id);
    const learned = fought.reduce((current, result) => giveExperience(current, result.fighterId, experience), context);
    const aftermath = { ...learned.aftermath, underdog: { ratingGap: gap, funds, experience }, fundsGained: learned.aftermath.fundsGained + funds };
    return happened({ ...learned, aftermath }, { type: "fundsGained", amount: funds, reason: "underdog", subjectId: null });
  }

  private ratingGap(context: PostBattleContext): number {
    const own = context.report.participants.find((p) => p.warbandId === context.campaign.warband.id);
    const strongestRival = Math.max(0, ...context.report.participants.filter((p) => p.warbandId !== context.campaign.warband.id).map((p) => p.rating));
    return own ? strongestRival - own.rating : 0;
  }
}
