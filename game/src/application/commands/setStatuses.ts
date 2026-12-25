import { applyEvents } from "../../domain/applyEvent";
import type { CampaignState } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import { findDead, findFighter } from "../../domain/model/warband";
import type { FighterStatus } from "../debug/fighterStatuses";
import { fighterStatuses } from "../debug/fighterStatuses";
import type { Command, CommandHandler, Outcome } from "./command";
import { accepted, refused, requirePhase } from "./command";

/**
 * Has a fighter in camp, or one of its dead, be in just the state asked for: given the statuses they lack, such as a wound, and freed
 * of the rest, all in one step. It is how whoever makes the game sees what comes of them.
 */
export const setStatuses: CommandHandler<Extract<Command, { type: "setStatuses" }>> = (state, { fighterId, statusIds }, context) => {
  const wrongPhase = requirePhase(state, "camp");
  if (wrongPhase) return refused(wrongPhase);
  const everyStatus = fighterStatuses(context.ruleset);
  const unknown = statusIds.find((statusId) => !everyStatus.some(({ id }) => id === statusId));
  if (unknown !== undefined) return refused({ code: "unknownStatus", statusId: unknown });
  const fighter = whoever(state, fighterId);
  if (!fighter) return refused({ code: "unknownFighter", fighterId });

  const isWanted = ({ id }: FighterStatus) => statusIds.includes(id);
  const changing = everyStatus.filter((status) => status.isOn(fighter, state) !== isWanted(status));
  const coming = changing.filter(isWanted);
  const isReplaced = ({ slot }: FighterStatus) => slot !== undefined && coming.some((status) => status.slot === slot);
  // Dead is the last of the statuses: nothing befalls the dead, so it goes before the others and comes after them.
  const going = changing.filter((status) => !isWanted(status) && !isReplaced(status)).toReversed();

  return [...going, ...coming].reduce<Outcome>((sofar, status) => {
    if (!sofar.ok) return sofar;
    const now = sofar.state;
    const current = whoever(now, fighterId) ?? fighter;
    const refusal = status.refusal(current, now, context);
    if (refusal) return refused(refusal);
    const events = isWanted(status) ? status.give(current, now, context) : status.takeAway(current, now, context);
    return { ok: true, state: applyEvents(now, events), events: [...sofar.events, ...events] };
  }, accepted(state));
};

/** Somebody of the band, alive or dead. */
function whoever({ warband }: CampaignState, fighterId: string): Fighter | undefined {
  return findFighter(warband, fighterId) ?? findDead(warband, fighterId);
}
