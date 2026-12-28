import type { BattleFighter } from "../../../../domain/battle/battleState";

/** So many wounds as a share of those somebody has left. */
export function shareOfWounds(wounds: number, { woundsLeft }: BattleFighter): number {
  return Math.min(1, wounds / Math.max(1, woundsLeft));
}
