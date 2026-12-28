import type { TacticalRefusal } from "../tacticalRefusal";
import type { Activation, Deed } from "../tacticalState";

/** What whoever acts may do in their turn. Commands, buttons, orders given ahead and the computer all ask this, so another rule needs nothing changed there. */
export interface TurnAllowance {
  /** Why they can't do such a thing any more, after what they have done; null where they can. */
  forbids(deed: Deed["type"], activation: Activation): TacticalRefusal | null;
  /** How many steps they may still walk, of as many as one walks at most (`TacticalRules.steps`). */
  stepsLeft(activation: Activation, steps: number): number;
  /** Whether their turn has begun, so that nobody else of their side may act in their place any more. */
  hasBegun(activation: Activation): boolean;
}
