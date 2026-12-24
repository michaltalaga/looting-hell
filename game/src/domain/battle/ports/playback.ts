import type { BattleState } from "../battleState";
import type { StrikeTiming } from "../blow";

/**
 * How long a turn-based battle's moves take: fighters walk their ways and strike their blows over a moment,
 * and no one acts until they have.
 */
export interface Playback {
  readonly strike: StrikeTiming;
  /** Whether a fighter is still walking or striking. */
  busy(state: BattleState): boolean;
  /** Lets this much time pass, in seconds: walking fighters walk on, and those done with a strike stand idle. Landing blows is the battle's own business. */
  advance(state: BattleState, seconds: number): BattleState;
}
