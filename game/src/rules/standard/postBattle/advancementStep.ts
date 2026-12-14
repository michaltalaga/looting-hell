import type { StatAdvance } from "../../../domain/model/aftermath";
import { updateFighterAftermath } from "../../../domain/model/aftermath";
import type { Fighter } from "../../../domain/model/fighter";
import type { StatDefinition } from "../../../domain/model/stats";
import { adjustStat } from "../../../domain/model/stats";
import { replaceFighter } from "../../../domain/model/warband";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { pickFrom } from "../../../domain/ports/randomSource";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";

/** Experience totals at which a fighter earns another advance. */
export const ADVANCE_THRESHOLDS: readonly number[] = [2, 5, 9, 14, 20, 27, 35, 44];

const ADVANCE_AMOUNT = 1;

/** Turns experience into advances: each threshold crossed raises a random stat. */
export class AdvancementStep implements PostBattleStep {
  readonly id = "advancement";

  private readonly thresholds: readonly number[];
  private readonly advanceable: readonly StatDefinition[];

  constructor(thresholds: readonly number[], advanceable: readonly StatDefinition[]) {
    this.thresholds = thresholds;
    this.advanceable = advanceable;
  }

  apply(context: PostBattleContext): PostBattleContext {
    return context.warband.fighters.reduce((current, fighter) => this.advance(current, fighter), context);
  }

  private advance(context: PostBattleContext, fighter: Fighter): PostBattleContext {
    const earned = this.thresholds.filter((threshold) => fighter.experience >= threshold).length;
    const pending = earned - fighter.advances;
    if (pending <= 0) return context;
    let advanced = fighter;
    const gains: StatAdvance[] = [];
    for (let i = 0; i < pending; i += 1) {
      const stat = this.pickStat(context.random, advanced);
      advanced = {
        ...advanced,
        stats: adjustStat(advanced.stats, stat, ADVANCE_AMOUNT),
        advances: advanced.advances + 1,
      };
      gains.push({ statId: stat.id, amount: ADVANCE_AMOUNT });
    }
    return {
      ...context,
      warband: replaceFighter(context.warband, advanced),
      aftermath: updateFighterAftermath(context.aftermath, fighter.id, (entry) => ({
        ...entry,
        advances: [...entry.advances, ...gains],
      })),
    };
  }

  /** A random stat that still has room to grow, or any if all are at their limit. */
  private pickStat(random: RandomSource, fighter: Fighter): StatDefinition {
    const growable = this.advanceable.filter((stat) => (fighter.stats[stat.id] ?? 0) < stat.max);
    return pickFrom(random, growable.length > 0 ? growable : this.advanceable);
  }
}
