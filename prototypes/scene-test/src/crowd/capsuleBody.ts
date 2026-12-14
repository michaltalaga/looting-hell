// Fallback bodies: plain team-coloured capsules, used when the baked animation
// or the fighter model can't be loaded.

import { Matrix, type Mesh, MeshBuilder, type Scene } from "@babylonjs/core";
import type { FighterPose } from "../fighterView";
import type { CrowdBody, PoseAnimator } from "./crowdBody";
import { InstanceBatch } from "./instanceBatch";
import type { CrowdMaterials } from "./teamLook";

const CAPSULE_HEIGHT = 1.8;
const CAPSULE_RADIUS = 0.28;
/** Where the weapon is held, relative to the feet. */
const GRIP_OFFSET = Matrix.Translation(0.35, 0.95, 0.15);

class StillPose implements PoseAnimator {
  setPose(_pose: FighterPose): void {}
  advance(_dt: number): void {}
}

export class CapsuleBody implements CrowdBody<StillPose> {
  readonly casters: readonly Mesh[];
  private readonly batches: InstanceBatch[];
  private readonly lift = Matrix.Translation(0, CAPSULE_HEIGHT / 2, 0);
  private readonly instance = new Matrix();

  constructor(
    scene: Scene,
    materials: CrowdMaterials,
    readonly notice: string,
  ) {
    const meshes = materials.teams.map((mats, team) => {
      const mesh = MeshBuilder.CreateCapsule(`capsule${team}`, { height: CAPSULE_HEIGHT, radius: CAPSULE_RADIUS }, scene);
      mesh.material = mats.cloth;
      mesh.receiveShadows = true;
      return mesh;
    });
    this.batches = meshes.map((m) => new InstanceBatch([m]));
    this.casters = meshes;
  }

  createAnimator(): StillPose {
    return new StillPose();
  }

  beginFrame(): void {
    for (const b of this.batches) b.begin();
  }

  addBody(team: number, placement: Matrix): void {
    this.lift.multiplyToRef(placement, this.instance);
    this.batches[team].add(this.instance);
  }

  gripMatrix(placement: Matrix, _anim: StillPose, out: Matrix): void {
    GRIP_OFFSET.multiplyToRef(placement, out);
  }

  endFrame(): void {
    for (const b of this.batches) b.end();
  }
}
