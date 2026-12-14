import type { BattleReadyRoster } from "../domain/contracts/battleReadyRoster";
import type { CampaignState } from "../domain/model/campaign";
import type { Fighter } from "../domain/model/fighter";
import type { HomeState } from "../domain/model/home";
import type { RecruitType } from "../domain/model/warband";
import type { EffectHooks, MusterDraft } from "../domain/rules/effects";
import { rosterFromDraft } from "../domain/rules/roster";
import type { CampaignContext } from "./campaignContext";
import { warbandTypeOf } from "./campaignContext";

/** Every active home effect folded into one set of hooks. */
export function hooksFor(context: CampaignContext, home: HomeState): EffectHooks {
  return context.effects.hooksFor(context.homeRules.activeEffects(home));
}

export function fighterCapacity(context: CampaignContext, state: CampaignState): number {
  return hooksFor(context, state.home).capacity(warbandTypeOf(context, state.warband.typeId).baseCapacity);
}

export function hireCost(context: CampaignContext, state: CampaignState, recruit: RecruitType): number {
  return hooksFor(context, state.home).recruitCost(recruit.cost, recruit);
}

/** The price of healing a fighter now, or null if they need no healing or can't be healed. */
export function healCost(context: CampaignContext, state: CampaignState, fighter: Fighter): number | null {
  const base = context.ruleset.healing.baseCost(fighter);
  return base === null ? null : hooksFor(context, state.home).healCost(base);
}

export interface MusterPreview {
  readonly draft: MusterDraft;
  readonly roster: BattleReadyRoster;
}

/** The roster the battle would receive now, plus the draft that still knows its sources. */
export function previewMuster(context: CampaignContext, state: CampaignState): MusterPreview {
  const type = warbandTypeOf(context, state.warband.typeId);
  const base = context.ruleset.muster.draft(state.warband, state.musterSelection, type, context.theme.equipment);
  const draft = hooksFor(context, state.home).muster(base, { stats: context.ruleset.stats });
  const chosen = state.warband.fighters.filter((fighter) => draft.fighters.some((f) => f.id === fighter.id));
  const roster = rosterFromDraft(draft, state.warband, context.ruleset.rating.rate(chosen));
  return { draft, roster };
}

/** The first eligible fighters, up to the muster limit. */
export function defaultSelection(context: CampaignContext, state: CampaignState): readonly string[] {
  return state.warband.fighters
    .filter((fighter) => context.ruleset.muster.isEligible(fighter))
    .slice(0, context.ruleset.muster.maxFighters)
    .map((fighter) => fighter.id);
}
