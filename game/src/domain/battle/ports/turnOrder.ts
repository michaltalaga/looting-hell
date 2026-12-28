import type { BattleFighter, BattleFighterId, SideId } from "../battleState";
import type { FightCause } from "../tacticalEvents";
import type { TacticalState } from "../tacticalState";

/** Whose turn it is next, and whether a new round begins with it. */
export interface NextTurn {
  readonly sideId: SideId;
  readonly opensRound: boolean;
}

/** Who acts when in a fight. Whatever ends a turn, offers one or plays one asks this, so another order needs nothing changed there. */
export interface TurnOrder {
  /** The side that acts first in a fight which begins as somebody who keeps watch notices the others. */
  opener(state: TacticalState, cause: FightCause): SideId;
  /** Whose turn it is once the fighter acting is done, while there are two sides to the fight. */
  after(state: TacticalState, fighterId: BattleFighterId): NextTurn;
  /** Whether a fighter has a turn left this round. */
  isYetToAct(state: TacticalState, fighter: BattleFighter): boolean;
  /** Whether whoever of the side to act goes next needn't wait for those of it still walking: only where that tells the side nothing it doesn't know, least of all whether anybody hides near. */
  goesAlongside(state: TacticalState): boolean;
}
