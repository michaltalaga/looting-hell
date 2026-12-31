import type { BattleMoment } from "../../../application/view/battle/battleToShow";

/** How long all of the battle stands still as a blow wounds somebody, in seconds: long enough to be felt, too short to be waited for. */
const STANDS_STILL = 0.13;

/** Has a battle stand still for a moment whenever a blow draws blood, so that it has weight. A miss, or a blow that an armour stops, holds up nothing. It is only for show: the rules know nothing of it. */
export class PauseAtHit {
  private left = 0;

  hear(event: BattleMoment): void {
    if (event.type === "blowLanded" && event.wounds > 0) this.left = STANDS_STILL;
  }

  /** For how many of these seconds the battle stands still; for the rest of them it goes on. */
  take(seconds: number): number {
    const taken = Math.min(this.left, seconds);
    this.left -= taken;
    return taken;
  }
}
