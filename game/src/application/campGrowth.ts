import type { StateEvent } from "../domain/events";
import type { CampaignState } from "../domain/model/campaign";
import type { Warband } from "../domain/model/warband";
import type { InNeed } from "../domain/rules/growthRules";
import type { DistrictNow } from "../domain/rules/hellMap";
import type { RaiseCheck } from "../domain/rules/homeRules";
import type { CampaignContext } from "./campaignContext";
import { growthRulesOf, homeRulesOf } from "./campaignContext";

/** What the questions here are asked of: who the band is and what it has, and what there is of its camp. */
export type BandAtHome = Pick<CampaignState, "warband" | "home">;

/** Whether the next level of an improvement can be added, funds aside: somebody has to be there for it and have what it is made of, and the home's own rules allow it. */
export function raiseCheck(context: CampaignContext, state: CampaignState, improvementId: string): RaiseCheck {
  const { nextLevel, refusals } = homeRulesOf(context, state).check(state.home, improvementId);
  const bar = growthRulesOf(context, state).barTo(improvementId, state.home, state.warband);
  return { nextLevel, refusals: bar ? [bar, ...refusals] : refusals };
}

/** A thing that somebody in the camp waits for, and where in hell it is to be had now. */
export interface Errand extends DistrictNow {
  readonly for: InNeed;
}

/** What the camp waits for that the band can get at now: it is to be had on whatever raid goes on in that district. */
export function errandsOf(context: CampaignContext, { warband, home }: BandAtHome): readonly Errand[] {
  const districts = context.hell.knownTo(warband).levels.flatMap(({ districts: now }) => now);
  return context.growthRulesFor(warband.typeId).inNeed(home, warband).flatMap((inNeed) => districts.filter(({ district }) => district.id === inNeed.needs.districtId).map((now) => ({ ...now, for: inNeed })));
}

/** What there is for the camp to be carried off from a mission, by the loot's id. */
export function thingsFor(missionId: string, context: CampaignContext, band: BandAtHome): readonly string[] {
  return errandsOf(context, band).filter(({ raid }) => raid.id === missionId).map(({ for: { needs } }) => needs.lootId);
}

/** What became of the camp while the band was away: somebody else may be there, and the camp further down the road. Nothing comes of the fight for the gate, as there was no camp yet. */
export function grownMeanwhile(context: CampaignContext, state: CampaignState): readonly StateEvent[] {
  const { opening } = context.missions;
  if (opening && state.lastAftermath?.missionId === opening.id) return [];
  const rules = growthRulesOf(context, state);
  const { newcomer, site } = rules.afterMission(state.home, state.warband);
  return [
    ...(newcomer === null ? [] : [{ type: "newcomerArrived", improvementId: newcomer } as const]),
    ...(site === null ? [] : [{ type: "campMoved", site, ...(rules.hasCemetery(site) ? { leftAtGate: buriedBefore(state.warband) } : {}) } as const]),
  ];
}

/** The dead who were in their graves already when the band set out on its last mission. */
function buriedBefore({ dead = [], battlesPlayed }: Warband): readonly string[] {
  return dead.filter(({ fellIn }) => fellIn?.battle !== battlesPlayed).map(({ id }) => id);
}
