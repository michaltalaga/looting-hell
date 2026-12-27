import { Matrix, Vector3 } from "@babylonjs/core";
import type { AssetContainer, Mesh, Quaternion } from "@babylonjs/core";
import type { HeldModel } from "../../battle/babylon/heldModel";
import { heldModelOf } from "../../battle/babylon/heldModel";
import { InstanceBatch } from "../../battle/babylon/instanceBatch";

/** Whatever hangs from a figure's bones is mirrored, and so is what is let go of. */
const MIRRORED = Matrix.Scaling(1, 1, -1);

/** A thing that hangs from nobody's bone, such as a relic on its way into the chest, drawn as many times over as is asked for. */
export class LooseThing {
  private readonly model: HeldModel;
  private readonly batches: readonly InstanceBatch[];

  /** `dress` gives its meshes their materials. */
  constructor(container: AssetContainer, dress: (mesh: Mesh) => void) {
    this.model = heldModelOf(container, dress);
    this.batches = this.model.meshes.map(({ mesh }) => new InstanceBatch(mesh, { colours: false, settings: mesh.bakedVertexAnimationManager !== null }));
  }

  get meshes(): readonly Mesh[] {
    return this.batches.map(({ mesh }) => mesh);
  }

  begin(): void {
    for (const batch of this.batches) batch.begin();
  }

  /** One more of it, there and turned so. */
  add(at: Vector3, turned: Quaternion): void {
    const place = placeOf(at, turned);
    this.model.meshes.forEach(({ local, worldInverse }, index) => this.batches[index]?.add(local.multiply(place).multiply(worldInverse)));
  }

  finish(): void {
    for (const batch of this.batches) batch.finish();
  }

  /** Every corner of one that is there and turned so. */
  cornersOf(at: Vector3, turned: Quaternion): readonly Vector3[] {
    const place = placeOf(at, turned);
    return this.model.corners.map((corner) => Vector3.TransformCoordinates(corner, place));
  }
}

const placeOf = (at: Vector3, turned: Quaternion): Matrix => MIRRORED.multiply(Matrix.Compose(Vector3.OneReadOnly, turned, at));
