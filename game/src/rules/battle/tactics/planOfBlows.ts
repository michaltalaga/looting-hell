import type { StrikeOdds, StrikePlan } from "../../../domain/battle/ports/tacticalRules";
import type { Effort } from "../../../domain/battle/ports/turnAllowance";
import { expectedWounds } from "../../../domain/battle/strikes";

/** Wounds nearer to each other than this are as many. */
const AS_MANY = 1e-6;

/** The blows, one after the other, that take the most wounds on average for what somebody has left to give; of equals those for the fewest action points. */
export function planOfBlows(strikes: readonly StrikeOdds[], woundsLeft: number, { points, blows }: Effort): StrikePlan | null {
  if (blows < 1) return null;
  let best: StrikePlan | null = null;
  for (const first of strikes) {
    if (first.points > points) continue;
    const takes = Math.min(woundsLeft, expectedWounds(first));
    const since = takes < woundsLeft ? planOfBlows(strikes.map((strike) => afterThat(strike, first)), woundsLeft - takes, { points: points - first.points, blows: blows - 1 }) : null;
    const plan = { first, wounds: takes + (since?.wounds ?? 0), points: first.points + (since?.points ?? 0) };
    if (!best || isBetter(plan, best)) best = plan;
  }
  return best;
}

/** What a strike takes once this one has been struck: more, where the weapon has to be loaded again. */
function afterThat(strike: StrikeOdds, { weapon }: StrikeOdds): StrikeOdds {
  return strike.weapon.id === weapon.id && strike.again !== undefined ? { ...strike, points: strike.again } : strike;
}

function isBetter(plan: StrikePlan, than: StrikePlan): boolean {
  const more = plan.wounds - than.wounds;
  return more > AS_MANY || (more > -AS_MANY && plan.points < than.points);
}
