import type { CampaignState } from "../../domain/model/campaign";
import type { ImprovementDefinition } from "../../domain/model/home";
import type { CampaignContext } from "../campaignContext";
import { growthRulesOf, homeRulesOf } from "../campaignContext";
import type { CampPlaceModel, WaitingModel } from "../view/campGrowthModel";
import { carriedName, lootName } from "./words";

/** Where the camp stands by now; null for one that has stood in one place from its first day. */
export function campPlace(state: CampaignState, context: CampaignContext): CampPlaceModel | null {
  const rules = growthRulesOf(context, state);
  const growth = rules.growthOf(state.home);
  if (!growth) return null;
  const { dead = [] } = state.warband;
  const { here, site, leftAtGate } = growth;
  return { site, hasCamp: here.length > 0, leftAtGate: leftAtGate ? dead.filter(({ id }) => leftAtGate.includes(id)).length : dead.length, hasCemetery: rules.hasCemetery(site) };
}

/** The improvements there is any word of in the camp yet, in the order it came. */
export function improvementsHere(state: CampaignState, context: CampaignContext): readonly ImprovementDefinition[] {
  const all = homeRulesOf(context, state).improvements();
  const growth = growthRulesOf(context, state).growthOf(state.home);
  return growth ? growth.here.flatMap((id) => all.find((improvement) => improvement.id === id) ?? []) : all;
}

/** Who turned up in the camp for an improvement, by their id among those who live there; null where nobody had to. */
export function comerFor(improvementId: string, state: CampaignState, context: CampaignContext): string | null {
  return state.home.growth?.here.includes(improvementId) ? growthRulesOf(context, state).newcomerFor(improvementId)?.villager ?? null : null;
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
  const isHere = !rules.inNeed(home, warband).some(({ needs }) => needs.lootId === lootId);
  return {
    villagerId: villager.id,
    name: villager.name,
    trade: villager.trade,
    asks: newcomer.asks,
    needs: lootId === undefined || isHere ? "Ready to build" : `Needs ${carriedName(context, lootId)}`,
    isNew: home.growth.here.at(-1) === improvementId && home.growth.lastCame === warband.battlesPlayed,
    thing: lootId !== undefined && propId !== undefined ? { lootId, name: lootName(context, lootId), propId, isHere } : null,
  };
}
