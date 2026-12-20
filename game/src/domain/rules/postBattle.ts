import type { BattleReport } from "../contracts/battleReport";
import type { AftermathRecord } from "../model/aftermath";
import type { MissionDefinition } from "../model/mission";
import type { Theme } from "../model/theme";
import type { Warband } from "../model/warband";
import type { RandomSource } from "../ports/randomSource";
import type { EffectHooks } from "./effects";

/** Everything a post-battle step may read, and the parts it may change. */
export interface PostBattleContext {
  readonly report: BattleReport;
  /** The mission fought for, if any. */
  readonly mission: MissionDefinition | null;
  readonly theme: Theme;
  readonly hooks: EffectHooks;
  readonly random: RandomSource;
  readonly warband: Warband;
  readonly funds: number;
  readonly aftermath: AftermathRecord;
}

/**
 * One step of the post-battle sequence, such as injuries or loot. The ruleset lists
 * its steps in order, so a step can be added, replaced or removed on its own.
 */
export interface PostBattleStep {
  readonly id: string;
  apply(context: PostBattleContext): PostBattleContext;
}

export function runSteps(steps: readonly PostBattleStep[], context: PostBattleContext): PostBattleContext {
  return steps.reduce((current, step) => step.apply(current), context);
}
