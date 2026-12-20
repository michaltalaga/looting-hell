import type { Params } from "../../domain/model/abilities";
import type { ImprovementEffect, SourcedEffect } from "../../domain/model/home";
import type { LootDefinition } from "../../domain/model/loot";
import type { RecruitType } from "../../domain/model/warband";
import type { EffectCategory, EffectEngine, EffectHandler, EffectHooks, MusterContext, MusterDraft } from "../../domain/rules/effects";
import type { ParamSpec } from "./params";
import { paramProblems } from "./params";

/** An effect handler plus the parameters it expects, so themes can be checked at startup. */
export interface RegisteredEffectHandler extends EffectHandler {
  readonly params: ParamSpec;
}

interface BoundEffect {
  readonly handler: EffectHandler;
  readonly params: Params;
  readonly improvementId: string;
}

/** Holds every effect handler and folds a home's active effects into one set of hooks. */
export class EffectRegistry implements EffectEngine {
  private readonly handlers = new Map<string, RegisteredEffectHandler>();

  constructor(handlers: readonly RegisteredEffectHandler[]) {
    for (const handler of handlers) {
      if (this.handlers.has(handler.kind)) throw new Error(`Two effect handlers for "${handler.kind}"`);
      this.handlers.set(handler.kind, handler);
    }
  }

  problemsWith(effect: ImprovementEffect): readonly string[] {
    const handler = this.handlers.get(effect.kind);
    if (!handler) return [`no handler for effect "${effect.kind}"`];
    return paramProblems(effect.params, handler.params).map((problem) => `${effect.kind}: ${problem}`);
  }

  categoryOf(kind: string): EffectCategory {
    return this.handler(kind).category;
  }

  hooksFor(effects: readonly SourcedEffect[]): EffectHooks {
    return new FoldedHooks(effects.map(({ effect, improvementId }) => ({
      handler: this.handler(effect.kind),
      params: effect.params,
      improvementId,
    })));
  }

  private handler(kind: string): RegisteredEffectHandler {
    const handler = this.handlers.get(kind);
    if (!handler) throw new Error(`No effect handler for "${kind}"`);
    return handler;
  }
}

/** Runs every bound effect's hook in turn, each seeing the result of the one before. */
class FoldedHooks implements EffectHooks {
  private readonly bound: readonly BoundEffect[];

  constructor(bound: readonly BoundEffect[]) {
    this.bound = bound;
  }

  recruitCost(cost: number, recruit: RecruitType): number {
    return this.fold(cost, (b, value) => b.handler.recruitCost?.(b.params, value, recruit) ?? value);
  }

  healCost(cost: number): number {
    return this.fold(cost, (b, value) => b.handler.healCost?.(b.params, value) ?? value);
  }

  capacity(base: number): number {
    return this.fold(base, (b, value) => b.handler.capacity?.(b.params, value) ?? value);
  }

  recovery(missions: number): number {
    return this.fold(missions, (b, value) => b.handler.recovery?.(b.params, value) ?? value);
  }

  intel(level: number): number {
    return this.fold(level, (b, value) => b.handler.intel?.(b.params, value) ?? value);
  }

  lootValue(amount: number, loot: LootDefinition): number {
    return this.fold(amount, (b, value) => b.handler.lootValue?.(b.params, value, loot) ?? value);
  }

  muster(draft: MusterDraft, context: MusterContext): MusterDraft {
    return this.fold(draft, (b, value) => b.handler.muster?.(b.params, value, { ...context, improvementId: b.improvementId }) ?? value);
  }

  private fold<T>(initial: T, step: (bound: BoundEffect, value: T) => T): T {
    return this.bound.reduce((value, bound) => step(bound, value), initial);
  }
}
