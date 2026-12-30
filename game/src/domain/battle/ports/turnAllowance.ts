import type { TacticalRefusal } from "../tacticalRefusal";
import type { Activation, Deed } from "../tacticalState";

/** What a fighter has for a turn: action points, and how many steps they would get if they walked all of them away. */
export interface TurnMeans {
  readonly points: number;
  readonly steps: number;
}

/** What somebody may still give to blows: so many action points, and so many blows at the most. */
export interface Effort {
  readonly points: number;
  readonly blows: number;
}

/** What whoever acts may do in their turn. Commands, buttons, orders given ahead and the computer all ask this, so another rule needs nothing changed there. */
export interface TurnAllowance {
  /** Why they can't do such a thing any more, after what they have done; null where they can. */
  forbids(deed: Deed["type"], activation: Activation, means: TurnMeans): TacticalRefusal | null;
  /** How many steps they may still walk. */
  stepsLeft(activation: Activation, means: TurnMeans): number;
  /** What they may still strike with. */
  effortLeft(activation: Activation, means: TurnMeans): Effort;
  /** Whether their turn has begun, so that nobody else of their side may act in their place any more. */
  hasBegun(activation: Activation): boolean;
}
