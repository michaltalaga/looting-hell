import type { FighterAftermath } from "../../domain/model/aftermath";
import type { CampaignState } from "../../domain/model/campaign";
import { findFighter } from "../../domain/model/warband";
import type { AdvancementRule } from "../../domain/rules/advancement";
import type { CampaignContext } from "../campaignContext";
import type { FillModel, GrowthModel } from "../view/viewModel";
import { fighterLevel, signed, statLabel } from "./words";

/** What a fighter learnt in a battle and how far it took them, or null for one who learnt nothing or is dead. */
export function growthModel(record: FighterAftermath, state: CampaignState, context: CampaignContext): GrowthModel | null {
  const fighter = findFighter(state.warband, record.fighterId);
  const { experienceGained: learnt, advances } = record;
  if (!fighter || record.died || (learnt === 0 && advances.length === 0)) return null;
  // Advances told of from before levels were made fewer may be more than the fighter has now.
  const before = Math.max(0, fighter.advances - advances.length);
  return {
    learnt: signed(learnt),
    of: "experience",
    fills: fillsBetween(fighter.experience - learnt, fighter.experience, context.ruleset.advancement),
    levels: advances.map(({ amount, statId }, index) => ({ label: fighterLevel(before + index + 1), gain: `${signed(amount)} ${statLabel(context, statId)}` })),
  };
}

/** Fills the way to each level between two totals of experience, and as far as it goes on the way to the one after. */
function fillsBetween(from: number, to: number, rule: Pick<AdvancementRule, "levelSpan">): readonly FillModel[] {
  const { begins, ends } = rule.levelSpan(from);
  if (ends === null) return [{ from: 1, to: 1 }];
  const share = (experience: number) => (experience - begins) / (ends - begins);
  return to < ends ? [{ from: share(from), to: share(to) }] : [{ from: share(from), to: 1 }, ...fillsBetween(ends, to, rule)];
}
