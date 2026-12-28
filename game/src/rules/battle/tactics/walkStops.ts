import type { WalkStop } from "../../../domain/battle/ports/walkStop";
import { placesOfThings, takesUp, thingOn } from "../../../domain/battle/thingsLying";

/** Whoever comes next to an enemy stops there: nobody runs past one within arm's reach. */
export const besideAnEnemy: WalkStop = ({ walker, enemies, space }) => (cell) => enemies.some((enemy) => space.holdsUp(enemy.at, walker.at, cell));

/** Whoever comes to something they take up stops to do so. */
export const atWhatTheyTakeUp: WalkStop = ({ battle, walker, space, tactics }) => {
  const isAtThing = space.lyingAt(placesOfThings(battle));
  return (cell) => {
    const thing = isAtThing(cell) ? thingOn(battle, cell, space) : null;
    return thing !== null && takesUp(battle, walker, thing, tactics);
  };
};
