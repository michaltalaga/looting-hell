import type { StateEvent } from "../../domain/events";
import type { CampaignState } from "../../domain/model/campaign";
import type { CampGrowth } from "../../domain/model/growth";
import type { LootDefinition } from "../../domain/model/loot";
import { keeps } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import { growthRulesOf, homeRulesOf } from "../campaignContext";
import { improvementName } from "../presenters/words";
import type { Milestone, MilestoneKind } from "./milestones";

/** Who has turned up in the camp, by what they want built there. */
export const NEWCOMERS: MilestoneKind = {
  heading: "In the camp",
  of: (state, context) => growthRulesOf(context, state).arrivals.map((improvementId) => newcomer(improvementId, context)),
};

/** What was brought out of hell for the camp to be built with. */
export const THINGS_FOR_THE_CAMP: MilestoneKind = {
  heading: "Brought for the camp",
  of: (_state, { theme }) => theme.loot.filter(({ forCamp }) => forCamp).map(thing),
};

/** How often the camp has moved on. */
export const CAMP_MOVES: MilestoneKind = {
  heading: "Where the camp stands",
  of: (state, context) => Array.from({ length: growthRulesOf(context, state).sites - 1 }, (_, index) => move(index + 1, context)),
};

const growthNow = (state: CampaignState, context: CampaignContext): CampGrowth => growthRulesOf(context, state).growthOf(state.home) ?? { here: [], site: 0 };

function newcomer(improvementId: string, context: CampaignContext): Milestone {
  const isOn = (state: CampaignState) => growthNow(state, context).here.includes(improvementId);
  const isBuilt = (state: CampaignState) => homeRulesOf(context, state).level(state.home, improvementId) > 0;
  const set = (state: CampaignState, here: readonly string[]): StateEvent => ({ type: "growthSet", growth: { ...growthNow(state, context), here } });
  return {
    id: `camp ${improvementId}`,
    name: improvementName(context, improvementId),
    isOn,
    outcome: (state) => (isOn(state) ? `No word of it in the camp${isBuilt(state) ? ", and what stands of it is gone" : ""}.` : "Somebody is there who wants it built."),
    give: (state) => [set(state, [...growthNow(state, context).here, improvementId])],
    takeAway: (state) => [...(isBuilt(state) ? [{ type: "improvementRemoved", improvementId } as const] : []), set(state, growthNow(state, context).here.filter((id) => id !== improvementId))],
  };
}

function thing({ id: lootId, name }: LootDefinition): Milestone {
  return {
    id: `thing ${lootId}`,
    name,
    isOn: ({ warband }) => keeps(warband, lootId),
    outcome: ({ warband }) => (keeps(warband, lootId) ? "Still in Hell, for somebody to ask for." : "Here to be built with."),
    give: () => [{ type: "lootKept", lootId, amount: 1 }],
    takeAway: ({ warband }) => warband.stash.filter((item) => item.lootId === lootId).map(({ amount }) => ({ type: "lootLost", lootId, amount })),
  };
}

/** The camp's move to one of its places. All the dead lie in their graves at the gate if it moves to its cemetery now. */
function move(site: number, context: CampaignContext): Milestone {
  const to = (state: CampaignState, place: number): readonly StateEvent[] => {
    const { leftAtGate: _, ...growth } = growthNow(state, context);
    const left = growthRulesOf(context, state).hasCemetery(place) ? { leftAtGate: (state.warband.dead ?? []).map(({ id }) => id) } : {};
    return [{ type: "growthSet", growth: { ...growth, site: place, ...left } }];
  };
  const isOn = (state: CampaignState) => growthNow(state, context).site >= site;
  return {
    id: `move ${site}`,
    name: `Move ${site}`,
    isOn,
    outcome: (state) => (isOn(state) ? "Back up the road, nearer the gate." : "Further down the road."),
    give: (state) => to(state, site),
    takeAway: (state) => to(state, site - 1),
  };
}
