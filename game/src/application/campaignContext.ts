import type { CampaignState } from "../domain/model/campaign";
import type { Fighter } from "../domain/model/fighter";
import type { Theme } from "../domain/model/theme";
import type { Wage, WarbandType } from "../domain/model/warband";
import { roleOf } from "../domain/model/warband";
import type { RandomSource } from "../domain/ports/randomSource";
import type { EffectEngine } from "../domain/rules/effects";
import type { HellMap } from "../domain/rules/hellMap";
import type { HomeRules } from "../domain/rules/homeRules";
import type { MissionBoard } from "../domain/rules/missionBoard";
import type { Ruleset } from "../domain/rules/ruleset";

/** The providers a campaign runs on. Chosen once, in the composition root. */
export interface CampaignContext {
  readonly theme: Theme;
  readonly ruleset: Ruleset;
  /** The home rules of a warband type: which buildings it may raise, and how they work for it. */
  readonly homeRulesFor: (warbandTypeId: string) => HomeRules;
  readonly missions: MissionBoard;
  readonly hell: HellMap;
  readonly effects: EffectEngine;
  readonly random: RandomSource;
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

/**
 * What each fighter of a warband type is paid: their type's wage, or the theme's usual one, and more for
 * each level gained. Who takes nothing (a leader at the head of their own band) takes nothing however good they get.
 * Whoever took over from a leader is paid as the leader was.
 */
export function wagesOf(context: CampaignContext, typeId: string): (fighter: Fighter) => Wage {
  const type = warbandTypeOf(context, typeId);
  const rise = context.theme.wageRise;
  const risen = (base: number, step: number, advances: number) => base > 0 ? base + step * advances : 0;
  return (fighter) => {
    const base = roleOf(type, fighter)?.wage ?? context.theme.wage;
    return { camp: risen(base.camp, rise.camp, fighter.advances), mission: risen(base.mission, rise.mission, fighter.advances) };
  };
}
