import type { TurnAllowance } from "../../../domain/battle/ports/turnAllowance";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { Activation, Deed } from "../../../domain/battle/tacticalState";
import { hasStruck, stepsWalked } from "../../../domain/battle/tacticalState";

/** A fighter walks, in as many goes as they like until their steps are used up, and strikes once, after which they do nothing more. Doors and putting something down cost nothing. */
export class WalkThenStrike implements TurnAllowance {
  forbids(_deed: Deed["type"], activation: Activation): TacticalRefusal | null {
    return hasStruck(activation) ? { code: "alreadyStruck" } : null;
  }

  stepsLeft(activation: Activation, steps: number): number {
    return hasStruck(activation) ? 0 : Math.max(0, steps - stepsWalked(activation));
  }

  hasBegun(activation: Activation): boolean {
    return hasStruck(activation) || stepsWalked(activation) > 0;
  }
}
