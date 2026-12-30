import type { StatAdvance } from "../../domain/model/aftermath";
import type { Fighter } from "../../domain/model/fighter";
import type { StatDefinition } from "../../domain/model/stats";
import { adjustStat, roomFor } from "../../domain/model/stats";
import type { RandomSource } from "../../domain/ports/randomSource";
import { pickFrom } from "../../domain/ports/randomSource";
import type { AdvanceChooser, AdvancementPath, AdvancementRule, LevelSpan } from "../../domain/rules/advancement";
import { FIGHT, SHOOT, STRENGTH, TOUGHNESS, WOUNDS } from "./stats";

/** Experience totals at which a fighter earns another level: three in all, the first one theirs from the start. */
export const ADVANCE_THRESHOLDS: readonly number[] = [8, 24];

/** How many branches a level-up offers. */
const BRANCHES = 2;

/** A way to grow at a level-up, and whom it is offered. */
export interface Growth extends StatAdvance {
  readonly suits: (fighter: Fighter) => boolean;
}

const isShooter = ({ stats }: Fighter): boolean => (stats[SHOOT.id] ?? 0) > (stats[FIGHT.id] ?? 0);
const isAnybody = (): boolean => true;

/** What a level may bring: few levels, so each is one to notice. Whoever shoots better than they fight goes on learning that. */
export const GROWTHS: readonly Growth[] = [
  { statId: SHOOT.id, amount: 1, suits: isShooter },
  { statId: FIGHT.id, amount: 1, suits: (fighter) => !isShooter(fighter) },
  { statId: STRENGTH.id, amount: 2, suits: (fighter) => !isShooter(fighter) },
  { statId: TOUGHNESS.id, amount: 2, suits: isAnybody },
  { statId: WOUNDS.id, amount: 8, suits: isAnybody },
];

/** How a rule of levels works. */
export interface LevelTerms {
  /** Noted on whoever grew by it: with another one, or other growths, all are to grow anew. */
  readonly id: string;
  readonly thresholds: readonly number[];
  readonly stats: readonly StatDefinition[];
  readonly path: AdvancementPath;
  readonly chooser: AdvanceChooser;
}

/** A level at each threshold of experience crossed: the path offers its branches and the chooser takes one. */
export class ThresholdAdvancement implements AdvancementRule {
  readonly id: string;
  private readonly thresholds: readonly number[];
  private readonly stats: readonly StatDefinition[];
  private readonly path: AdvancementPath;
  private readonly chooser: AdvanceChooser;

  constructor({ id, thresholds, stats, path, chooser }: LevelTerms) {
    this.id = id;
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

/** Two branches at each level-up: two different ways to grow that suit the fighter and that they have room for. */
export class StatBranches implements AdvancementPath {
  private readonly growths: readonly Growth[];
  private readonly stats: readonly StatDefinition[];

  constructor(growths: readonly Growth[], stats: readonly StatDefinition[]) {
    this.growths = growths;
    this.stats = stats;
  }

  options(fighter: Fighter, random: RandomSource): readonly StatAdvance[] {
    const suiting = this.growths.filter((growth) => growth.suits(fighter));
    const growable = suiting.filter(({ statId }) => (fighter.stats[statId] ?? 0) < (this.stats.find(({ id }) => id === statId)?.max ?? 0));
    const pool = [...(growable.length > 0 ? growable : suiting)];
    const picked: StatAdvance[] = [];
    while (picked.length < BRANCHES && pool.length > 0) {
      const { statId, amount } = pool.splice(pool.indexOf(pickFrom(random, pool)), 1)[0] as Growth;
      picked.push({ statId, amount });
    }
    return picked;
  }
}

/** Level-ups are automatic for now: one of the branches is taken at random. */
export class AutomaticChoice implements AdvanceChooser {
  choose(_fighter: Fighter, options: readonly StatAdvance[], random: RandomSource): StatAdvance {
    return pickFrom(random, options);
  }
}
