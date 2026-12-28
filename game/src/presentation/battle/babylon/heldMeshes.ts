import type { AssetContainer, Mesh, TransformNode } from "@babylonjs/core";
import type { ModelPiece } from "../../engine/drawnPart";
import type { HeldModel, HeldPiece } from "../../figures/heldModel";
import { heldModel } from "../../figures/heldModel";
import type { Matrix } from "../../space/matrix";
import type { Vector3 } from "../../space/vector3";
import { DrawnMesh } from "./drawnMesh";
import { InstanceBatches } from "./instanceBatches";
import { piecesOf } from "./modelPieces";
import { bendLimbs } from "./shots/bentLimbs";

/** A mesh of something held. */
export class HeldMesh extends DrawnMesh implements HeldPiece {
  readonly local: Matrix;
  readonly corners: readonly Vector3[];

  constructor(mesh: Mesh, { local, corners }: Omit<ModelPiece, "name">, batches: InstanceBatches) {
    super(mesh, batches);
    this.local = local;
    this.corners = corners;
  }

  faces(): ArrayLike<number> {
    return this.mesh.getIndices() ?? [];
  }
}

/** A model's own copy, ready to be drawn many times over at bones, by `batches`; `dress` gives its meshes their materials. */
export function heldModelOf(container: AssetContainer, dress: (mesh: Mesh) => void, batches = new InstanceBatches()): HeldModel<HeldMesh> {
  const copy = container.instantiateModelsToScene((name) => `held ${name}`, false, { doNotInstantiate: true });
  for (const group of copy.animationGroups) group.dispose();
  // The model's root keeps its mirror in each mesh's own matrix, as it would hanging from a bone.
  const model = heldModel(piecesOf(copy.rootNodes[0] as TransformNode).map(({ mesh, ...piece }) => new HeldMesh(mesh, piece, batches)));
  bendLimbs(model.string, model.pieces);
  for (const { mesh } of model.pieces) dress(mesh);
  return model;
}
