import type { CampaignState } from "../../domain/model/campaign";
import type { Refusal } from "../../domain/model/refusal";
import type { CampaignContext } from "../campaignContext";

const MINUS = "−";

/** "25 gold". */
export function money(amount: number, context: CampaignContext): string {
  return `${amount} ${context.theme.skin.currencyName}`;
}

/** "+25" or "−18". */
export function signed(amount: number): string {
  return amount < 0 ? `${MINUS}${Math.abs(amount)}` : `+${amount}`;
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function improvementName(context: CampaignContext, improvementId: string): string {
  return context.homeRules.definition(improvementId)?.name ?? improvementId;
}

export function fighterName(state: CampaignState, fighterId: string): string {
  return state.warband.fighters.find((fighter) => fighter.id === fighterId)?.name ?? "That fighter";
}

export function injuryName(context: CampaignContext, injuryId: string): string {
  return context.ruleset.injuries.find((injury) => injury.id === injuryId)?.name ?? injuryId;
}

export function abilityName(context: CampaignContext, abilityId: string): string {
  return context.theme.abilities.find((ability) => ability.id === abilityId)?.name ?? abilityId;
}

export function lootName(context: CampaignContext, lootId: string): string {
  return context.theme.loot.find((loot) => loot.id === lootId)?.name ?? lootId;
}

export function statLabel(context: CampaignContext, statId: string): string {
  return context.ruleset.stats.find((stat) => stat.id === statId)?.label ?? statId;
}

/** A sentence a player can read for any refusal. */
export function describeRefusal(refusal: Refusal, state: CampaignState, context: CampaignContext): string {
  switch (refusal.code) {
    case "insufficientFunds":
      return `Not enough ${context.theme.skin.currencyName}: it costs ${refusal.cost} and you have ${refusal.balance}.`;
    case "maxLevel":
      return "Already at its highest level.";
    case "prerequisite":
      return `Needs ${improvementName(context, refusal.improvementId)}, level ${refusal.level}.`;
    case "exclusive":
      return `Ruled out by ${improvementName(context, refusal.takenBy)}.`;
    case "capacity":
      return `Needs ${refusal.needed} capacity; ${refusal.free} free.`;
    case "rosterFull":
      return `No free places: the warband holds ${refusal.capacity}.`;
    case "notHireable":
      return "That kind of fighter can't be hired.";
    case "notRecovering":
      return `${fighterName(state, refusal.fighterId)} needs no healing.`;
    case "notHealable":
      return `${fighterName(state, refusal.fighterId)} can't be healed.`;
    case "unknownFighter":
      return "That fighter isn't in the warband.";
    case "unknownImprovement":
      return `There is no such ${context.theme.skin.improvementNoun}.`;
    case "wrongPhase":
      return `That can't be done during the ${refusal.actual}.`;
    case "musterFull":
      return `At most ${refusal.max} fighters can go.`;
    case "notEligible":
      return `${fighterName(state, refusal.fighterId)} can't fight yet.`;
    case "emptyMuster":
      return "Choose at least one fighter.";
    case "invalidReport":
      return `The battle report was rejected: ${refusal.reason}.`;
    case "invalidAmount":
      return `${refusal.amount} isn't an amount that can be added.`;
  }
}
