import type { Matrix, Vector3 } from "@babylonjs/core";

/** The physics of one fighter's remains: its parts, joined (a ragdoll) or loose (pieces). */
export interface PartSimulation {
  readonly partCount: number;
  /** Sets one part moving at `velocity`, spinning at `spin` (radians a second about each axis). */
  setMotion(part: number, velocity: Vector3, spin: Vector3): void;
  /** Adds `velocity` to every part's. */
  push(velocity: Vector3): void;
  /** Each part's frame now: where it is and how it is turned. */
  framesInto(out: readonly Matrix[]): void;
  /** Slows the parts down hard, so remains that still roll or twitch come to rest soon. */
  calm(): void;
  /** The fastest any part moves, in metres a second. */
  topSpeed(): number;
  dispose(): void;
}
