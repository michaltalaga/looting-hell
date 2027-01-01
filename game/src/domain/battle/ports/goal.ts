import type { BattleFighterId, SideId } from "../battleState";
import type { Point } from "../point";
import type { TacticalFact } from "../tacticalEvents";
import type { TacticalState } from "../tacticalState";
import type { GridSpace } from "./gridSpace";

/** A side that has got what it was out for, and what came of that besides. */
export interface Reached {
  readonly sideId: SideId;
  readonly events: readonly TacticalFact[];
}

/** Where a side is to go for something: over a spot, or over somebody who stands there. */
export interface GoalSign {
  readonly id: string;
  readonly at: Point;
  /** The spot it is said over, where that is another one. */
  readonly over?: Point;
  /** What is there, as it stands within a sentence, such as "the strongbox". */
  readonly name: string;
  readonly fighterId?: BattleFighterId;
  /** For what is to be broken down: the share of what it holds that is left. */
  readonly left?: number;
}

/**
 * One thing that a side may be out for in a battle. A battle has a list of them and none knows of the others, so another way to
 * win is one more in the list. Each says only what there is to say of it.
 */
export interface Goal {
  /** Who wins the battle by it at this moment, without having to say so; null where nobody does. */
  readonly reached?: (state: TacticalState, space: GridSpace) => Reached | null;
  /** Whether a side has won by it, and may say so whenever it likes. */
  readonly isDone?: (state: TacticalState, sideId: SideId) => boolean;
  /** Whether a side that could be done here otherwise, as with the field to itself, still has to do this first. */
  readonly isStillToDo?: (state: TacticalState, sideId: SideId) => boolean;
  /** What there is for the side to do about it now, such as "take the strongbox and get out"; null where there is nothing. */
  readonly task?: (state: TacticalState, sideId: SideId) => string | null;
  /** How a side that has won the battle did it, in a sentence or two, where it was by this; null where it wasn't. */
  readonly victory?: (state: TacticalState, sideId: SideId) => string | null;
  /** Whether a side that was sent for it has done it; null where it wasn't sent for this. */
  readonly isObjectiveMet?: (state: TacticalState, sideId: SideId) => boolean | null;
  /** Where the side is to go next for it, while it is to go anywhere; `seen` are the enemies in its sight. */
  readonly signs?: (state: TacticalState, sideId: SideId, seen: ReadonlySet<BattleFighterId>) => readonly GoalSign[];
  /** The cells the side has to get out over for it now; none while it hasn't to. */
  readonly wayOut?: (state: TacticalState, sideId: SideId) => readonly Point[];
}
