import type { Mesh } from "@babylonjs/core";
import type { BodyPart, Skin } from "../../figures/body";
import { DrawnMesh } from "./drawnMesh";
import type { InstanceBatches } from "./instanceBatches";

/** A mesh of a baked body, moved by the graphics card. */
export class BakedPart extends DrawnMesh implements BodyPart {
  far: BakedPart | null = null;
  private readonly recording: number;

  constructor(mesh: Mesh, batches: InstanceBatches, recording: number) {
    super(mesh, batches);
    this.recording = recording;
  }

  skin(): Skin | null {
    const [corners, bones, weights] = ["position", "matricesIndices", "matricesWeights"].map((kind) => this.mesh.getVerticesData(kind));
    return corners && bones && weights ? { corners, bones, weights, recording: this.recording } : null;
  }
}
