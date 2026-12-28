/** A place on the camp's ground, in metres: `x` to the viewer's right, `z` away from the viewer. */
export interface GroundPoint {
  readonly x: number;
  readonly z: number;
}

/** Where a thing stands and the way it faces, in degrees: 0 toward the viewer, 90 toward the viewer's right, 180 away. */
export interface Standing extends GroundPoint {
  readonly turn: number;
}

/** A place beside a thing, as the thing's own front sees it: `x` to its right as one looks at its front, `out` ahead of its front. */
export interface Beside {
  readonly x: number;
  readonly out: number;
  /** The way one faces there, from the way the thing does: 180 looks back at it. */
  readonly turn: number;
}

const HALF_TURN = 180;
const toRadians = (degrees: number) => (degrees * Math.PI) / HALF_TURN;

/** The way a turn faces, one metre long. */
export function wayOf(turn: number): GroundPoint {
  return { x: Math.sin(toRadians(turn)), z: -Math.cos(toRadians(turn)) };
}

/** The turn that faces one place from another. */
export function turnToward(from: GroundPoint, to: GroundPoint): number {
  return (Math.atan2(to.x - from.x, from.z - to.z) * HALF_TURN) / Math.PI;
}

/** How far one has to turn from facing one way to face another, the short way round, in degrees: less than 0 the other way. */
export const turnedBetween = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180;

/** Where on the ground a place beside a thing is, with the thing drawn `scale` times its size. */
export function besideOf(thing: Standing, { x, out, turn }: Beside, scale = 1): Standing {
  const ahead = wayOf(thing.turn);
  return {
    x: thing.x + (out * ahead.x - x * ahead.z) * scale,
    z: thing.z + (out * ahead.z + x * ahead.x) * scale,
    turn: thing.turn + turn,
  };
}
