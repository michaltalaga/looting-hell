import type { Theme } from "../domain/model/theme";
import type { WarbandType } from "../domain/model/warband";
import type { RandomSource } from "../domain/ports/randomSource";
import type { EffectEngine } from "../domain/rules/effects";
import type { HomeRules } from "../domain/rules/homeRules";
import type { Ruleset } from "../domain/rules/ruleset";

/** The providers a campaign runs on. Chosen once, in the composition root. */
export interface CampaignContext {
  readonly theme: Theme;
  readonly ruleset: Ruleset;
  readonly homeRules: HomeRules;
  readonly effects: EffectEngine;
  readonly random: RandomSource;
}

export function warbandTypeOf(context: CampaignContext, typeId: string): WarbandType {
  const type = context.theme.warbandTypes.find((candidate) => candidate.id === typeId);
  if (!type) throw new Error(`Theme "${context.theme.id}" has no warband type "${typeId}"`);
  return type;
}
