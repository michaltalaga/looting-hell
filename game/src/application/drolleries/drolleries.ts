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

/** What becomes of them as a battle ends: those that came with another one stay after it, and the rest are up to chance, which leaves all as it is in tests and simulated campaigns. */
export function rollDrolleries(state: CampaignState, context: CampaignContext): readonly StateEvent[] {
  const there = drolleriesThere(state.drolleries);
  const before = Object.keys(there.byChance);
  const byChance = context.whims ? context.ruleset.drolleries.turnUp(all(context), there, state.warband.battlesPlayed, context.whims) : before;
  const staying = all(context).filter((drollery) => there.byChance[drollery.id] === undefined && isWithAnother(drollery, state, context));
  const ids = [...byChance, ...staying.map(({ id }) => id)];
  const isSame = ids.length === before.length && ids.every((id) => before.includes(id));
  return isSame ? [] : [{ type: "drolleriesTurnedUp", drolleryIds: ids }];
}

/** Whether an occasion that a drollery asks for is there; always, where it asks for none. */
export function hasOccasion(occasionId: string | undefined, state: CampaignState, context: CampaignContext): boolean {
  return occasionId === undefined || OCCASIONS.some(({ id, isNow }) => id === occasionId && isNow(state, context));
}

const all = ({ theme }: CampaignContext): readonly Drollery[] => theme.drolleries ?? [];

function isThere(drollery: Drollery, state: CampaignState, context: CampaignContext): boolean {
  const { id, needs, suits } = drollery;
  const { byChance, switchedOn } = drolleriesThere(state.drolleries);
  const isUp = switchedOn.includes(id) || ((byChance[id] !== undefined || isWithAnother(drollery, state, context)) && hasOccasion(suits, state, context));
  return isUp && hasOccasion(needs, state, context);
}

/** Whether the one it follows is there now. */
const isWithAnother = ({ follows }: Drollery, state: CampaignState, context: CampaignContext): boolean => follows !== undefined && isDrolleryNow(follows, state, context);
