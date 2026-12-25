import type { StatAdvance } from "../../domain/model/aftermath";
import type { Fighter } from "../../domain/model/fighter";
import type { StatDefinition } from "../../domain/model/stats";
import { adjustStat, roomFor } from "../../domain/model/stats";
import type { RandomSource } from "../../domain/ports/randomSource";
import { pickFrom } from "../../domain/ports/randomSource";
import type { AdvanceChooser, AdvancementPath, AdvancementRule, LevelSpan } from "../../domain/rules/advancement";

/** Experience totals at which a fighter earns another advance. */
export const ADVANCE_THRESHOLDS: readonly number[] = [2, 5, 9, 14, 20, 27, 35, 44];

const ADVANCE_AMOUNT = 1;
/** How many branches a level-up offers. */
const BRANCHES = 2;

/** A level at each threshold of experience crossed: the path offers its branches and the chooser takes one. */
export class ThresholdAdvancement implements AdvancementRule {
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

  levelUps(fighter: Fighter, random: RandomSource): readonly StatAdvance[] {
    const earned = this.thresholds.filter((threshold) => fighter.experience >= threshold).length;
    const gains: StatAdvance[] = [];
    let grown = fighter;
    while (grown.advances < earned) {
      const { statId, amount } = this.chooser.choose(grown, this.path.options(grown, random), random);
      const stat = this.stat(statId);
      gains.push({ statId, amount: roomFor(grown.stats, stat, amount) });
      grown = { ...grown, stats: adjustStat(grown.stats, stat, amount), advances: grown.advances + 1 };
    }
    return gains;
  }

  levelSpan(experience: number): LevelSpan {
    return {
      begins: this.thresholds.findLast((threshold) => experience >= threshold) ?? 0,
      ends: this.thresholds.find((threshold) => experience < threshold) ?? null,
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
