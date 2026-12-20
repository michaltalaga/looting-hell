import type { BattleState } from "../battleState";

/**
 * How a turn-based battle's moves play out on screen: the rules decide at once, then fighters walk their
 * ways and swing their weapons over a moment, and no one acts until they have.
 */
export interface Playback {
  /** How long a strike is shown, in seconds. */
  readonly strikeSeconds: number;
  /** Whether a fighter is still walking or striking. */
  busy(state: BattleState): boolean;
  /** Lets this much time pass, in seconds: walking fighters walk on, striking ones finish their swing. */
  advance(state: BattleState, seconds: number): BattleState;
}
