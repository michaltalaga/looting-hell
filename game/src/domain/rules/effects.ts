import type { Params, SourcedAbility } from "../model/abilities";
import type { ImprovementEffect, SourcedEffect } from "../model/home";
import type { LootDefinition } from "../model/loot";
import type { StatDefinition, Stats } from "../model/stats";
import type { RecruitType } from "../model/warband";

/**
 * How an effect reaches the battle: as a plain roster change, as an ability reference,
 * or not at all (it only changes life at home).
 */
export type EffectCategory = "roster" | "ability" | "home";

export interface DraftEquipment {
  readonly equipmentId: string;
  /** The improvement that granted it, or null for the fighter's own gear. */
  readonly fromImprovementId: string | null;
}

export interface DraftStatChange {
  readonly statId: string;
  readonly amount: number;
  readonly improvementId: string;
}

export interface DraftFighter {
  readonly id: string;
  readonly name: string;
  readonly recruitId: string;
  readonly stats: Stats;
  readonly equipment: readonly DraftEquipment[];
  readonly statChanges: readonly DraftStatChange[];
}

/** A roster on its way into battle, still knowing where each change came from. */
export interface MusterDraft {
  readonly fighters: readonly DraftFighter[];
  readonly abilities: readonly SourcedAbility[];
}

export interface MusterContext {
  readonly stats: readonly StatDefinition[];
}

export interface EffectContext {
  readonly improvementId: string;
}

/**
 * Interprets one kind of improvement effect. Each hook is optional: a handler joins
 * only the moments it cares about. Registering a handler is all it takes to add a kind.
 */
export interface EffectHandler {
  readonly kind: string;
  readonly category: EffectCategory;
  recruitCost?(params: Params, cost: number, recruit: RecruitType): number;
  healCost?(params: Params, cost: number): number;
  /** How many fighters the band may keep. */
  capacity?(params: Params, capacity: number): number;
  /** How many missions a recovering fighter mends by for each mission. */
  recovery?(params: Params, missions: number): number;
  /** How much is known of a mission's guards: 0 is a rough word, more is a scout's count. */
  intel?(params: Params, level: number): number;
  lootValue?(params: Params, amount: number, loot: LootDefinition): number;
  muster?(params: Params, draft: MusterDraft, context: MusterContext & EffectContext): MusterDraft;
}

/** Every active effect folded into one set of hooks. */
export interface EffectHooks {
  recruitCost(cost: number, recruit: RecruitType): number;
  healCost(cost: number): number;
  capacity(base: number): number;
  recovery(missions: number): number;
  intel(level: number): number;
  lootValue(amount: number, loot: LootDefinition): number;
  muster(draft: MusterDraft, context: MusterContext): MusterDraft;
}

/** Knows every registered effect handler. */
export interface EffectEngine {
  /** What is wrong with an effect as a theme wrote it: an unknown kind or bad parameters. */
  problemsWith(effect: ImprovementEffect): readonly string[];
  categoryOf(kind: string): EffectCategory;
  hooksFor(effects: readonly SourcedEffect[]): EffectHooks;
}
