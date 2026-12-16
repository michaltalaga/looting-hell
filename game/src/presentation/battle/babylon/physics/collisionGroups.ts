/** What a physics shape is, for deciding what it bumps into. */
export const COLLISION = {
  /** The board: ground, walls, houses. */
  world: 1,
  /** A ragdoll's parts. */
  ragdoll: 2,
  /** A fighter's flying pieces. */
  piece: 4,
} as const;

/**
 * Remains bump into the board and into each other's kind, never their own: a ragdoll's joints
 * keep its parts apart, a torn fighter's pieces start out overlapping, and a pile costs little
 * this way. Bodies lying among others hardly ever show it.
 */
export const COLLIDES_WITH = {
  world: COLLISION.ragdoll | COLLISION.piece,
  ragdoll: COLLISION.world | COLLISION.piece,
  piece: COLLISION.world | COLLISION.ragdoll,
} as const;

export type CollisionGroup = keyof typeof COLLISION;
