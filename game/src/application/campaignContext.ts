import type { CampaignState } from "../domain/model/campaign";
import type { Fighter } from "../domain/model/fighter";
import type { Theme } from "../domain/model/theme";
import type { Wage, WarbandType } from "../domain/model/warband";
import type { RandomSource } from "../domain/ports/randomSource";
import type { EffectEngine } from "../domain/rules/effects";
import type { GrowthRules } from "../domain/rules/growthRules";
import type { HellMap } from "../domain/rules/hellMap";
import type { HomeRules } from "../domain/rules/homeRules";
import type { MissionBoard } from "../domain/rules/missionBoard";
import type { PayTerms } from "../domain/rules/payScale";
import type { Ruleset } from "../domain/rules/ruleset";

/** The providers a campaign runs on. Chosen once, in the composition root. */
export interface CampaignContext {
  readonly theme: Theme;
  readonly ruleset: Ruleset;
  /** The home rules of a warband type: which buildings it may raise, and how they work for it. */
  readonly homeRulesFor: (warbandTypeId: string) => HomeRules;
  /** How a warband type's camp grows. */
  readonly growthRulesFor: (warbandTypeId: string) => GrowthRules;
  readonly missions: MissionBoard;
  readonly hell: HellMap;
  readonly effects: EffectEngine;
  readonly random: RandomSource;
  /** Dice for what is only for fun, apart from the game's own, which have to roll the same again whatever turned up; null where nothing is to. */
  readonly whims: RandomSource | null;
}

export function warbandTypeOf(context: CampaignContext, typeId: string): WarbandType {
  const type = context.theme.warbandTypes.find((candidate) => candidate.id === typeId);
  if (!type) throw new Error(`Theme "${context.theme.id}" has no warband type "${typeId}"`);
  return type;
}

/** The home rules of the campaign's own warband. */
export function homeRulesOf(context: CampaignContext, state: CampaignState): HomeRules {
  return context.homeRulesFor(state.warband.typeId);
}

/** How the camp of the campaign's own warband grows. */
export function growthRulesOf(context: CampaignContext, state: CampaignState): GrowthRules {
  return context.growthRulesFor(state.warband.typeId);
}

/** What each fighter of a warband type is paid, by the ruleset's scale. */
export function wagesOf(context: CampaignContext, typeId: string): (fighter: Fighter) => Wage {
  const terms = payTermsOf(context, typeId);
  return (fighter) => context.ruleset.pay.wage(fighter, terms);
}

/** What a warband type's pay is worked out from. */
export function payTermsOf(context: CampaignContext, typeId: string): PayTerms {
  return { type: warbandTypeOf(context, typeId), usual: context.theme.wage, rise: context.theme.wageRise };
}
