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

  /** One more of it, there and turned so, drawn as many times larger along each of its own axes as `large` says. */
  add(at: Vector3, turned: Quaternion, large?: Vector3): void {
    this.addIn(looseIn(at, turned, large));
  }

  /** One more of it, in a place of its own, mirrored as whatever somebody holds is. */
  addIn(place: Matrix): void {
    this.model.meshes.forEach(({ local, worldInverse }, index) => this.batches[index]?.add(local.multiply(place).multiply(worldInverse)));
  }

  finish(): void {
    for (const batch of this.batches) batch.finish();
  }

  /** Its corners as it is made, for whoever works out where it may lie. */
  get corners(): readonly Vector3[] {
    return this.model.corners;
  }

  /** Every corner of one that is there and turned so, and as large. */
  cornersOf(at: Vector3, turned: Quaternion, large?: Vector3): readonly Vector3[] {
    const place = looseIn(at, turned, large);
    return this.model.corners.map((corner) => Vector3.TransformCoordinates(corner, place));
  }
}

/** The place of a thing that is there, turned so and drawn this large, or along each of its own axes. */
export const looseIn = (at: Vector3, turned: Quaternion, large: number | Vector3 = 1): Matrix => MIRRORED.multiply(Matrix.Compose(typeof large === "number" ? new Vector3(large, large, large) : large, turned, at));
