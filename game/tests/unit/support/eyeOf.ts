import type { TargetCamera } from "@babylonjs/core";
import type { Eye } from "../../../src/presentation/space/eye";

/** The eye that the engine's camera looks with, in a view that it has filled. */
export function eyeOf(camera: TargetCamera): Eye {
  const { position: at, rotation: { x: down, y: turn }, fov: opening, minZ: near, maxZ: far } = camera;
  return { at, turn, down, opening, aspect: camera.getEngine().getAspectRatio(camera), near, far };
}
