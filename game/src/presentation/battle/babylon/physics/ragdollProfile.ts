/** A direction as x, y, z. */
export type Direction = readonly [number, number, number];

/**
 * How one body joins its parent. A ball turns every way within a cone (`swing`, radians) and
 * twists along the bone (`twist`). A hinge bends one way only, towards `bend` (a direction in the
 * figure's own frame, facing +Z), from straight up to `max` radians.
 */
export type RagdollJoint =
  | { readonly kind: "ball"; readonly swing: number; readonly twist: number }
  | { readonly kind: "hinge"; readonly bend: Direction; readonly max: number };

/** One rigid body of a ragdoll, and one piece when a fighter is blown apart. */
export interface RagdollPart {
  readonly name: string;
  /** The bone the body follows: it starts at this bone's head. */
  readonly from: string;
  /** The bone whose head is the body's far end. */
  readonly to: string;
  /** Thickness, in metres. */
  readonly radius: number;
  /** Kilograms. */
  readonly mass: number;
  /** The part it hangs from, and how; the first part has neither. */
  readonly parent?: string;
  readonly joint?: RagdollJoint;
}

/**
 * Which bodies a skeleton family's ragdoll is made of. Every bone rides with the part whose
 * `from` bone is its nearest ancestor (fingers with the forearm, the jaw with the head).
 */
export interface RagdollProfile {
  readonly parts: readonly RagdollPart[];
}
