import type { AbilityGrant } from "../../../domain/model/abilities";
import type { Fighter } from "../../../domain/model/fighter";
import { leaderTypeOf, leads, replaceFighter } from "../../../domain/model/warband";
import type { PostBattleContext, PostBattleStep } from "../../../domain/rules/postBattle";
import type { SuccessionRule } from "../../../domain/rules/succession";

/**
 * A band that has lost its leader goes on under one of those left, who gets the leader's abilities beside
 * their own. It asks who leads, not who died, so a band that somehow has no leader finds one too.
 */
export class SuccessionStep implements PostBattleStep {
  readonly id = "succession";

  private readonly rule: SuccessionRule;

  constructor(rule: SuccessionRule) {
    this.rule = rule;
  }

  apply(context: PostBattleContext): PostBattleContext {
    const type = context.theme.warbandTypes.find((candidate) => candidate.id === context.warband.typeId);
    const leader = type && leaderTypeOf(type);
    if (!leader || context.warband.fighters.some((fighter) => leads(type, fighter))) return context;
    const heir = this.rule.heir(context.warband.fighters);
    if (!heir) return context;
    const abilities = withAbilities(heir.abilities, leader.abilities);
    return {
      ...context,
      warband: replaceFighter(context.warband, { ...heir, leadsAs: leader.id, abilities }),
      aftermath: { ...context.aftermath, newLeaderId: heir.id },
    };
  }
}

function withAbilities(own: readonly AbilityGrant[], gained: readonly AbilityGrant[]): readonly AbilityGrant[] {
  return [...own, ...gained.filter((grant) => !own.some((known) => known.id === grant.id))];
}

/** The most experienced fighter left takes over; of equals, the one longest with the band. */
export class MostExperienced implements SuccessionRule {
  heir(fighters: readonly Fighter[]): Fighter | null {
    return fighters.toSorted((a, b) => b.experience - a.experience)[0] ?? null;
  }
}
