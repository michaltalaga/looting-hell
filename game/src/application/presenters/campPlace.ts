import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { growthRulesOf, homeRulesOf } from "../campaignContext";
import type { CampPlaceModel, WaitingModel } from "../view/campGrowthModel";
import { lootName } from "./words";

/** Where the camp stands by now; null for one that has stood in one place from its first day. */
export function campPlace(state: CampaignState, context: CampaignContext): CampPlaceModel | null {
  const rules = growthRulesOf(context, state);
  const growth = rules.growthOf(state.home);
  if (!growth) return null;
  const { dead = [] } = state.warband;
  const { site, leftAtGate } = growth;
  return { site, leftAtGate: leftAtGate ? dead.filter(({ id }) => leftAtGate.includes(id)).length : dead.length, hasCemetery: rules.hasCemetery(site) };
}

/** Whether there is any word of an improvement in the camp yet. */
export function isKnownOf(improvementId: string, state: CampaignState, context: CampaignContext): boolean {
  return growthRulesOf(context, state).growthOf(state.home)?.here.includes(improvementId) ?? true;
}

/** Whoever waits for an improvement to be built; null once it is, and where nobody had to turn up for it. */
export function waitingFor(improvementId: string, state: CampaignState, context: CampaignContext): WaitingModel | null {
  const { home, warband } = state;
  if (!home.growth?.here.includes(improvementId) || homeRulesOf(context, state).level(home, improvementId) > 0) return null;
  const rules = growthRulesOf(context, state);
  const newcomer = rules.newcomerFor(improvementId);
  const villager = context.theme.clients?.find(({ id }) => id === newcomer?.villager);
  if (!newcomer || !villager) return null;
  const lootId = newcomer.needs?.lootId;
  const propId = context.theme.loot.find(({ id }) => id === lootId)?.carried?.prop;
  return {
    villagerId: villager.id,
    name: villager.name,
    trade: villager.trade,
    asks: newcomer.asks,
    isNew: home.growth.here.at(-1) === improvementId && home.growth.lastCame === warband.battlesPlayed,
    thing: lootId !== undefined && propId !== undefined ? { lootId, name: lootName(context, lootId), propId, isHere: !rules.inNeed(home, warband).some(({ needs }) => needs.lootId === lootId) } : null,
  };
}
