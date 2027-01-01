import { applyEvents } from "../../domain/applyEvent";
import type { StateEvent } from "../../domain/events";
import { MILESTONES } from "../debug/milestones";
import type { Command, CommandHandler } from "./command";
import { accepted, refused } from "./command";

/**
 * Has the band have just the milestones asked for, such as the relics it won, in any phase: it is given those it lacks and loses the
 * rest, all in one step. It is how whoever makes the game sees what comes of them.
 */
export const setMilestones: CommandHandler<Extract<Command, { type: "setMilestones" }>> = (state, { milestoneIds }, context) => {
  const all = MILESTONES.flatMap(({ of }) => of(state, context));
  const unknown = milestoneIds.find((milestoneId) => !all.some(({ id }) => id === milestoneId));
  if (unknown !== undefined) return refused({ code: "unknownMilestone", milestoneId: unknown });
  const isWanted = (id: string) => milestoneIds.includes(id);
  // One after another, as one may go by what another has changed.
  const events = all.reduce<readonly StateEvent[]>((before, milestone) => {
    const now = applyEvents(state, before);
    const isGiven = isWanted(milestone.id);
    return milestone.isOn(now) === isGiven ? before : [...before, ...(isGiven ? milestone.give(now) : milestone.takeAway(now))];
  }, []);
  return accepted(state, ...events);
};
