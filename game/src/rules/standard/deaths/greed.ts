import { findOf, inBothHands } from "../../../domain/battle/plunder";
import { hasPrize } from "../../../domain/battle/prize";
import type { WayToDie } from "../../../domain/rules/deaths";
import { allOf, justBefore } from "./lastDeeds";

/** With what the band had come for on their back. */
export const withThePrize: WayToDie = {
  kind: "with-the-prize",
  names: ["prize"],
  told: ({ battle: { battle }, fighter }) => (battle.prize && hasPrize(battle, fighter) ? { prize: battle.prize.name } : null),
};

/** With something in both hands, so that they couldn't strike back. */
export const handsFull: WayToDie = {
  kind: "hands-full",
  names: ["loot"],
  told: ({ battle: { battle }, fighter }) => {
    const held = inBothHands(battle, fighter);
    return held && { loot: held.name };
  },
};

/** Right after picking something up, with a fight on. */
export const wentBackForIt: WayToDie = {
  kind: "went-back",
  names: ["loot"],
  told: (fall) => {
    const taken = allOf(fall, "findTaken").findLast((happening) => happening.event.fighterId === fall.fighter.id && happening.before.phase === "fighting" && justBefore(fall, happening));
    const find = taken && findOf(taken.before.battle, taken.event.findId);
    return find ? { loot: find.name } : null;
  },
};
