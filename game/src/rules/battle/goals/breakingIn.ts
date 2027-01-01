import { barrierBefore, isBrokenDown, middleOfBarrier } from "../../../domain/battle/barrier";
import type { Goal } from "../../../domain/battle/ports/goal";

/** Breaking down what stands in the side's way, such as a shut gate: that ends the battle there and then, whoever still stands, and nothing else does. */
export const breakingIn: Goal = {
  reached: ({ battle }) => {
    const sideId = battle.barrier?.sideId;
    return sideId !== undefined && isBrokenDown(battle, sideId) ? { sideId, events: [] } : null;
  },
  isStillToDo: ({ battle }, sideId) => barrierBefore(battle, sideId) !== null,
  isObjectiveMet: ({ battle }, sideId) => (battle.barrier?.sideId === sideId ? isBrokenDown(battle, sideId) : null),
  task: ({ battle }, sideId) => {
    const barrier = barrierBefore(battle, sideId);
    return barrier && `break down ${barrier.name}`;
  },
  victory: ({ battle }, sideId) => (isBrokenDown(battle, sideId) ? `${battle.barrier?.name} is broken down.` : null),
  signs: ({ battle }, sideId) => {
    const barrier = barrierBefore(battle, sideId);
    return barrier ? [{ id: barrier.propId, at: middleOfBarrier(barrier), name: barrier.name, left: barrier.holdsStill / barrier.holds }] : [];
  },
};
