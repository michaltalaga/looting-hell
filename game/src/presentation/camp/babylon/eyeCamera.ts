import type { Scene } from "@babylonjs/core";
import { TargetCamera, Vector3 } from "@babylonjs/core";
import type { Eye } from "../../space/eye";

/** The engine's camera, which stands wherever the viewer's eye is and sees as much. */
export class EyeCamera {
  readonly camera: TargetCamera;
  private readonly viewer: () => Eye;

  constructor(scene: Scene, viewer: () => Eye) {
    this.viewer = viewer;
    this.camera = new TargetCamera("viewer", Vector3.Zero(), scene);
    this.follow();
  }

  /** Has it stand where the viewer is now. */
  follow(): void {
    const { at, turn, down, opening, near, far } = this.viewer();
    this.camera.position.set(at.x, at.y, at.z);
    this.camera.rotation.set(down, turn, 0);
    this.camera.fov = opening;
    this.camera.minZ = near;
    this.camera.maxZ = far;
  }
}
