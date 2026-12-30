import type { StateEvent } from "../../domain/events";
import type { CampaignState } from "../../domain/model/campaign";
import type { Drollery } from "../../domain/model/drollery";
import { drolleriesThere } from "../../domain/model/drollery";
import type { CampaignContext } from "../campaignContext";
import { OCCASIONS } from "./occasions";

/**
 * The drolleries there are now, by id: all that anybody who shows one, or has something come of it, has to ask. It is the
 * same for as long as the campaign stands at the same moment, on every screen and after the page is loaded anew.
 */
export function drolleriesNow(state: CampaignState, context: CampaignContext): readonly string[] {
  return all(context).filter((drollery) => isThere(drollery, state, context)).map(({ id }) => id);
}

/** Whether there is anything of this one now. */
export function isDrolleryNow(id: string, state: CampaignState, context: CampaignContext): boolean {
  return all(context).some((drollery) => drollery.id === id && isThere(drollery, state, context));
}

/** What chance makes of them as a battle ends; nothing where they are left out, as in tests and simulated campaigns. */
export function rollDrolleries(state: CampaignState, context: CampaignContext): readonly StateEvent[] {
  if (!context.whims) return [];
  const there = drolleriesThere(state.drolleries);
  const ids = context.ruleset.drolleries.turnUp(all(context), there, state.warband.battlesPlayed, context.whims);
  const before = Object.keys(there.byChance);
  const isSame = ids.length === before.length && ids.every((id) => before.includes(id));
  return isSame ? [] : [{ type: "drolleriesTurnedUp", drolleryIds: ids }];
}

/** Whether an occasion that a drollery asks for is there; always, where it asks for none. */
export function hasOccasion(occasionId: string | undefined, state: CampaignState, context: CampaignContext): boolean {
  return occasionId === undefined || OCCASIONS.some(({ id, isNow }) => id === occasionId && isNow(state, context));
}

const all = ({ theme }: CampaignContext): readonly Drollery[] => theme.drolleries ?? [];

function isThere({ id, needs, suits }: Drollery, state: CampaignState, context: CampaignContext): boolean {
  const { byChance, switchedOn } = drolleriesThere(state.drolleries);
  const isUp = switchedOn.includes(id) || (byChance[id] !== undefined && hasOccasion(suits, state, context));
  return isUp && hasOccasion(needs, state, context);
}
