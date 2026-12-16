import { PhysicsShapeCapsule, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { Rig } from "./rig.ts";

/** How much of a capsule's radius is taken off each end, so neighbouring parts overlap less. */
const END_INSET = 0.6;

/** One capsule per rig part, along its span from the part's frame origin, as thick as the part. */
export function partCapsules(scene: Scene, rig: Rig, spans: readonly Vector3[]): PhysicsShapeCapsule[] {
  return rig.parts.map((part, index) => capsule(scene, spans[index]!, part.spec.radius));
}

function capsule(scene: Scene, span: Vector3, radius: number): PhysicsShapeCapsule {
  const length = span.length();
  const inset = Math.min(radius * END_INSET, length / 2);
  const dir = length > 0 ? span.scale(1 / length) : Vector3.Up();
  return new PhysicsShapeCapsule(dir.scale(inset), dir.scale(length - inset), radius, scene);
}
