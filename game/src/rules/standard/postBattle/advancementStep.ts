import type { StatAdvance } from "../../../domain/model/aftermath";
import { updateFighterAftermath } from "../../../domain/model/aftermath";
import type { Fighter } from "../../../domain/model/fighter";
import type { StatDefinition } from "../../../domain/model/stats";
import { adjustStat } from "../../../domain/model/stats";
import { replaceFighter } from "../../../domain/model/warband";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { pickFrom } from "../../../domain/ports/randomSource";
import type { AdvanceChooser, AdvancementPath } from "../../../domain/rules/advancement";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";

/** Experience totals at which a fighter earns another advance. */
export const ADVANCE_THRESHOLDS: readonly number[] = [2, 5, 9, 14, 20, 27, 35, 44];

const ADVANCE_AMOUNT = 1;
/** How many branches a level-up offers. */
const BRANCHES = 2;

/** Turns experience into level-ups: at each threshold crossed, the path offers its branches and the chooser takes one. */
export class AdvancementStep implements PostBattleStep {
  readonly id = "advancement";

  private readonly thresholds: readonly number[];
  private readonly stats: readonly StatDefinition[];
  private readonly path: AdvancementPath;
  private readonly chooser: AdvanceChooser;

  constructor(thresholds: readonly number[], stats: readonly StatDefinition[], path: AdvancementPath, chooser: AdvanceChooser) {
    this.thresholds = thresholds;
    this.stats = stats;
    this.path = path;
    this.chooser = chooser;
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
      const gain = this.chooser.choose(advanced, this.path.options(advanced, context.random), context.random);
      advanced = { ...advanced, stats: adjustStat(advanced.stats, this.stat(gain.statId), gain.amount), advances: advanced.advances + 1 };
      gains.push(gain);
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

  private stat(statId: string): StatDefinition {
    const definition = this.stats.find((stat) => stat.id === statId);
    if (!definition) throw new Error(`A level-up names unknown stat "${statId}"`);
    return definition;
  }
}

/** Two branches at each level-up: a raise of each of two different stats that still have room to grow. */
export class StatBranches implements AdvancementPath {
  private readonly advanceable: readonly StatDefinition[];

  constructor(advanceable: readonly StatDefinition[]) {
    this.advanceable = advanceable;
  }

  options(fighter: Fighter, random: RandomSource): readonly StatAdvance[] {
    const growable = this.advanceable.filter((stat) => (fighter.stats[stat.id] ?? 0) < stat.max);
    const pool = [...(growable.length > 0 ? growable : this.advanceable)];
    const picked: StatDefinition[] = [];
    while (picked.length < BRANCHES && pool.length > 0) {
      const stat = pickFrom(random, pool);
      picked.push(stat);
      pool.splice(pool.indexOf(stat), 1);
    }
    return picked.map((stat) => ({ statId: stat.id, amount: ADVANCE_AMOUNT }));
  }
}

/** Level-ups are automatic for now: one of the branches is taken at random. */
export class AutomaticChoice implements AdvanceChooser {
  choose(_fighter: Fighter, options: readonly StatAdvance[], random: RandomSource): StatAdvance {
    return pickFrom(random, options);
  }
}
