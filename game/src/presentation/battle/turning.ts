/** How fast a fighter turns to face a new way, in radians a second. */
export const TURN_SPEED = 10;

/** An angle turned toward another by at most this much, the short way round. */
export function turnedToward(from: number, to: number, most: number): number {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return Math.abs(difference) <= most ? to : from + Math.sign(difference) * most;
}
