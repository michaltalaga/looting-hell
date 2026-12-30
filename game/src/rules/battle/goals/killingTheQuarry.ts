import { lastSideStanding } from "../../../domain/battle/battleState";
import type { Goal } from "../../../domain/battle/ports/goal";
import { isQuarryDown, quarryOf } from "../../../domain/battle/quarry";

/** Killing the one the side came for: it may leave as soon as they have fallen, whoever else still stands. They are pointed to only while in sight. */
export const killingTheQuarry: Goal = {
  isDone: ({ battle }, sideId) => isQuarryDown(battle, sideId),
  isObjectiveMet: ({ battle }, sideId) => (battle.quarry?.sideId === sideId ? isQuarryDown(battle, sideId) : null),
  task: ({ battle }, sideId) => {
    if (isQuarryDown(battle, sideId)) return `${battle.quarry?.name} is dead: leave whenever you like`;
    const hunted = quarryOf(battle, sideId);
    return hunted ? `kill ${hunted.quarry.name}` : null;
  },
  victory: ({ battle }, sideId) => (isQuarryDown(battle, sideId) && lastSideStanding(battle) !== sideId ? `${battle.quarry?.name} is dead, and ${battle.quarry?.thenOthers ?? "the others may keep the field"}.` : null),
  signs: ({ battle }, sideId, seen) => {
    const hunted = quarryOf(battle, sideId);
    return hunted && seen.has(hunted.fighter.id) ? [{ id: hunted.fighter.id, at: hunted.fighter.at, name: hunted.quarry.name, fighterId: hunted.fighter.id }] : [];
  },
};
