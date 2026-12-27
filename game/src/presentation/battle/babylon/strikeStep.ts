/** How far short of its target's middle a weapon stops, in metres: it goes into the body, never out behind it. */
const SHORT_OF_MIDDLE = 0.1;
/** The furthest a fighter steps in to strike, in metres. */
const LONGEST_STEP_IN = 1.3;
/** A step is made at least this fast, in metres a second, and takes at most this long, in seconds: it is over before the weapon lands. */
const STEP_SPEED = 3.2;
const LONGEST_STEP_TIME = 0.28;

/**
 * How far a fighter steps toward its target (below zero: back from it) so that a weapon that reaches this far ahead of it
 * lands on the target. Whoever shoots does so from the spot, however near the target is, and only makes room for the weapon.
 */
export function stepToStrike(distance: number, reach: number, shoots: boolean): number {
  const step = furthestStep(distance, reach);
  if (shoots) return Math.min(0, step);
  return step > LONGEST_STEP_IN ? 0 : step;
}

/** The furthest toward its target a fighter may be while what it holds is this far ahead of it: any further and it would come out behind the target. */
export function furthestStep(distance: number, reach: number): number {
  return distance - SHORT_OF_MIDDLE - reach;
}

/** Where a step that is `from` now has got to after this long, on its way to `wanted` and back on the spot once `timeLeft` seconds have passed. */
export function steppedOn(from: number, wanted: number, timeLeft: number, elapsed: number): number {
  const speed = Math.max(STEP_SPEED, Math.abs(wanted) / LONGEST_STEP_TIME);
  const furthest = timeLeft * speed;
  const to = Math.min(furthest, Math.max(-furthest, wanted));
  const most = elapsed * speed;
  return from + Math.min(most, Math.max(-most, to - from));
}
