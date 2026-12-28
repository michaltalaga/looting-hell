import type { BattleState } from "../battleState";
import type { StrikeTiming } from "../blow";
import type { Gait } from "../pace";
import type { Weapon } from "../weapon";

/**
 * How long a turn-based battle's moves take: fighters walk their ways and strike their blows over a moment,
 * and no one acts until they have.
 */
export interface Playback {
  /** How long a strike takes with this weapon at a target this far off, in metres. */
  strike(weapon: Weapon, distance: number): StrikeTiming;
  /** How fighters go their ways now. */
  gait(): Gait;
  /** Whether a fighter is still walking or striking. */
  busy(state: BattleState): boolean;
  /** Seconds until somebody gets to the next spot of their way, if nothing stops them; without end while nobody is on one. */
  untilNextSpot(state: BattleState): number;
  /** Lets this much time pass, in seconds: walking fighters walk on, and those done with a strike stand idle. Landing blows is the battle's own business. */
  advance(state: BattleState, seconds: number): BattleState;
}
