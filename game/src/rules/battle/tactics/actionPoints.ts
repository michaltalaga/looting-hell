import type { Effort, TurnAllowance, TurnMeans } from "../../../domain/battle/ports/turnAllowance";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { Activation, Deed } from "../../../domain/battle/tacticalState";
import { hasCalledOrLoaded, hasStruck, pointsStruck, stepsWalked } from "../../../domain/battle/tacticalState";

/** What rounding leaves of a point that has just been used up. */
const NEXT_TO_NOTHING = 1e-6;

/**
 * A turn is so many action points: each blow takes as many as its weapon says, and each begun stretch of the way one, whose rest is
 * still theirs to walk. In whatever order, for as long as a whole point is left. Doors and putting something down cost nothing.
 * The free blow of one who attacks before anybody knew is one blow with any weapon.
 */
export class ActionPoints implements TurnAllowance {
  forbids(_deed: Deed["type"], activation: Activation, means: TurnMeans): TacticalRefusal | null {
    const isOver = activation.isFree ? hasStruck(activation) : pointsLeft(activation, means) < 1;
    return isOver ? { code: "nothingLeft" } : null;
  }

  stepsLeft(activation: Activation, { points, steps }: TurnMeans): number {
    if (activation.isFree) return 0;
    return Math.max(0, ((points - pointsStruck(activation)) * steps) / points - stepsWalked(activation));
  }

  effortLeft(activation: Activation, means: TurnMeans): Effort {
    if (activation.isFree) return { points: means.points, blows: hasStruck(activation) ? 0 : 1 };
    return { points: pointsLeft(activation, means), blows: Infinity };
  }

  hasBegun(activation: Activation): boolean {
    return hasStruck(activation) || hasCalledOrLoaded(activation) || stepsWalked(activation) > 0;
  }
}

/** The whole action points left. */
function pointsLeft(activation: Activation, { points, steps }: TurnMeans): number {
  const walked = steps > 0 ? Math.ceil((stepsWalked(activation) * points) / steps - NEXT_TO_NOTHING) : 0;
  return Math.max(0, points - pointsStruck(activation) - walked);
}
