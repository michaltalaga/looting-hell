/** How fast a fighter turns to face a new way, in radians a second. */
export const TURN_SPEED = 10;

/** The same angle the shorter way round, in radians. */
export const turnOf = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** An angle turned toward another by at most this much, the short way round. */
export function turnedToward(from: number, to: number, most: number): number {
  const difference = turnOf(to - from);
  return Math.abs(difference) <= most ? to : from + Math.sign(difference) * most;
}
