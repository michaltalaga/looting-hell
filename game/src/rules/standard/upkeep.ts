import type { HomeState } from "../../domain/model/home";
import type { HomeRules } from "../../domain/rules/homeRules";
import type { ArrearsContext, ArrearsRule, ArrearsSettlement, UpkeepBill, UpkeepContext, UpkeepPolicy } from "../../domain/rules/ruleset";

/**
 * Upkeep is charged for each mission, not for each real day, so a player who plays once a week
 * isn't punished for being away. Buildings cost their keep; every fighter is paid, those who
 * went on the mission at its higher wage, so sending more than a mission pays isn't worth it.
 */
export class PerMissionUpkeep implements UpkeepPolicy {
  bill(context: UpkeepContext): UpkeepBill {
    const sent = new Set(context.sent);
    const wages = context.fighters.reduce((total, fighter) => {
      const wage = context.wageOf(fighter);
      return total + (sent.has(fighter.id) ? wage.mission : wage.camp);
    }, 0);
    return { buildings: context.homeRules.upkeep(context.home) * context.missions, wages: wages * context.missions };
  }
}

/**
 * When the funds can't cover upkeep, improvements lose levels, the most expensive first,
 * until what's left can be paid. A provisional default: the design leaves this open.
 */
export class LowerLevelsWhenUnpaid implements ArrearsRule {
  settle(context: ArrearsContext): ArrearsSettlement {
    let home = context.home;
    const lowered: string[] = [];
    while (context.dueFor(home) > context.funds) {
      const target = mostExpensive(home, context.homeRules);
      if (!target) break;
      home = context.homeRules.lower(home, target);
      lowered.push(target);
    }
    return { home, paid: Math.min(context.dueFor(home), context.funds), lowered };
  }
}

function mostExpensive(home: HomeState, rules: HomeRules): string | undefined {
  return rules
    .improvements()
    .map((improvement) => ({ id: improvement.id, upkeep: rules.improvementUpkeep(home, improvement.id) }))
    .filter((candidate) => candidate.upkeep > 0)
    .sort((a, b) => b.upkeep - a.upkeep || a.id.localeCompare(b.id))[0]?.id;
}
