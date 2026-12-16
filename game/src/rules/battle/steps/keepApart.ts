import type { BattleFighter } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { FlowStep } from "../../../domain/battle/ports/battleFlow";
import type { Point } from "../../../domain/battle/point";

/** How close two standing fighters' centres may come, in metres. */
const PERSONAL_SPACE = 0.7;
/** How much of their overlap two crowded fighters undo in one step, each taking half. */
const PUSH_SHARE = 0.5;

/** Fighters that crowd into one another step apart, where there is room to. */
export const keepApart: FlowStep = (state, _seconds, { space }) => {
  const standing = state.fighters.filter(isStanding);
  const pushes = new Map<string, Point>();
  const push = (fighter: BattleFighter, x: number, z: number) => {
    const sum = pushes.get(fighter.id) ?? { x: 0, z: 0 };
    pushes.set(fighter.id, { x: sum.x + x, z: sum.z + z });
  };
  for (const [index, first] of standing.entries()) {
    for (const second of standing.slice(index + 1)) {
      const distance = space.distance(first.at, second.at);
      if (distance >= PERSONAL_SPACE) continue;
      // Two on the very same spot part along the board's width.
      const [x, z] = distance > 0 ? [(second.at.x - first.at.x) / distance, (second.at.z - first.at.z) / distance] : [1, 0];
      const shove = ((PERSONAL_SPACE - distance) * PUSH_SHARE) / 2;
      push(first, -x * shove, -z * shove);
      push(second, x * shove, z * shove);
    }
  }
  if (pushes.size === 0) return { state, events: [] };
  const fighters = state.fighters.map((fighter) => {
    const shift = pushes.get(fighter.id);
    if (!shift) return fighter;
    const at = { x: fighter.at.x + shift.x, z: fighter.at.z + shift.z };
    return space.canStand(at) ? { ...fighter, at } : fighter;
  });
  return { state: { ...state, fighters }, events: [] };
};
