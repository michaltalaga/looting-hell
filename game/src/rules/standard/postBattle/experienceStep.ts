import { updateFighterAftermath } from "../../../domain/model/aftermath";
import { findFighter } from "../../../domain/model/warband";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import { happened } from "../../../domain/rules/postBattle";

export interface ExperienceAwards {
  /** For a fighter who was still standing at the end. */
  readonly surviving: number;
  /** For each fighter of the winning warband who is still alive. */
  readonly victory: number;
  /** For each action of a kind, such as a takedown. Kinds not listed earn nothing. */
  readonly perAction: Readonly<Record<string, number>>;
}

export const STANDARD_EXPERIENCE: ExperienceAwards = {
  surviving: 1,
  victory: 1,
  perAction: { takedown: 1, lootCarried: 1, objective: 1 },
};

/** Gives experience to every fighter who fought and is still alive. */
export class ExperienceStep implements PostBattleStep {
  readonly id = "experience";

  private readonly awards: ExperienceAwards;

  constructor(awards: ExperienceAwards) {
    this.awards = awards;
  }

  apply(context: PostBattleContext): PostBattleContext {
    const ownResults = context.report.fighters.filter((r) => r.warbandId === context.campaign.warband.id);
    return ownResults.reduce((current, result) => giveExperience(current, result.fighterId, this.earned(context, result.fighterId, !result.takenOut)), context);
  }

  private earned(context: PostBattleContext, fighterId: string, survived: boolean): number {
    const won = context.report.winnerWarbandId === context.campaign.warband.id;
    const fromActions = context.report.actions
      .filter((action) => action.warbandId === context.campaign.warband.id && action.fighterId === fighterId)
      .reduce((total, action) => total + (this.awards.perAction[action.kind] ?? 0) * action.count, 0);
    return fromActions + (survived ? this.awards.surviving : 0) + (won ? this.awards.victory : 0);
  }
}

/** Gives a fighter still in the band so much experience, and notes it in the aftermath. */
export function giveExperience(context: PostBattleContext, fighterId: string, amount: number): PostBattleContext {
  if (!findFighter(context.campaign.warband, fighterId) || amount === 0) return context;
  const aftermath = updateFighterAftermath(context.aftermath, fighterId, (entry) => ({ ...entry, experienceGained: entry.experienceGained + amount }));
  return happened({ ...context, aftermath }, { type: "experienceGained", fighterId, amount });
}
