import { applyEvents } from "../applyEvent";
import type { BattleReport } from "../contracts/battleReport";
import type { StateEvent } from "../events";
import type { AftermathRecord } from "../model/aftermath";
import type { CampaignState } from "../model/campaign";
import type { MissionDefinition } from "../model/mission";
import type { Theme } from "../model/theme";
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
  /** Whether a drollery is there for a campaign as it stands, for a step that something comes of one in. */
  readonly hasDrollery: (drolleryId: string, campaign: CampaignState) => boolean;
  /** The campaign as the steps so far have left it: changed only by what happens (`happened`). */
  readonly campaign: CampaignState;
  /** What the steps so far made happen, in order. */
  readonly events: readonly StateEvent[];
  /** The summary the steps write for the player, beside what they make happen. */
  readonly aftermath: AftermathRecord;
}

/** The sequence once these have happened too. */
export function happened(context: PostBattleContext, ...events: readonly StateEvent[]): PostBattleContext {
  return { ...context, campaign: applyEvents(context.campaign, events), events: [...context.events, ...events] };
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
