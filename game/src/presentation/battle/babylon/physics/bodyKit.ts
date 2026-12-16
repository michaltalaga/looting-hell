import type { Mesh, Scene, Vector3 } from "@babylonjs/core";
import type { EffectsBody } from "./effectsCrowd.ts";
import { copiesOf, pieceMeshes, ragdollMeshes } from "./layerMeshes.ts";
import { PiecePose } from "./piecePose.ts";
import { PoseLayer } from "./poseLayer.ts";
import type { RagdollProfile } from "./ragdollProfile.ts";
import { rigFor } from "./rig.ts";
import type { Rig } from "./rig.ts";
import { partSpan } from "./takeover.ts";

/** How many fighters' remains of one body each layer can hold. */
export interface LayerSizes {
  readonly flyingRagdolls: number;
  readonly flyingPieces: number;
  readonly lying: number;
}

/** A remains' layers: one drawn from a texture sent every frame, one from a texture sent only when it changes. */
export interface LayerPair {
  readonly flying: PoseLayer;
  readonly lying: PoseLayer;
}

/** What it takes to throw or tear apart fighters of one body: its rig and the layers that draw its remains. */
export class BodyKit {
  readonly rig: Rig;
  readonly spans: readonly Vector3[];
  readonly ragdolls: LayerPair;
  readonly pieces: LayerPair;
  readonly piecePose: PiecePose;
  private readonly pieceOriginals: readonly Mesh[];

  constructor(scene: Scene, body: EffectsBody, profile: RagdollProfile, sizes: LayerSizes) {
    this.rig = rigFor(profile, body.boneNames, body.boneParents);
    this.spans = this.rig.parts.map((_, part) => partSpan(body, this.rig, part));
    this.piecePose = new PiecePose(body, this.rig);
    const name = `remains-${body.id}`;
    this.ragdolls = {
      flying: new PoseLayer(scene, ragdollMeshes(body, `${name}-ragdolls-flying`), body.floatsPerRow, sizes.flyingRagdolls),
      lying: new PoseLayer(scene, ragdollMeshes(body, `${name}-ragdolls-lying`), body.floatsPerRow, sizes.lying),
    };
    this.pieceOriginals = pieceMeshes(scene, body, this.rig, `${name}-pieces-flying`);
    this.pieces = {
      flying: new PoseLayer(scene, this.pieceOriginals, this.piecePose.floatsPerRow, sizes.flyingPieces),
      lying: new PoseLayer(scene, copiesOf(this.pieceOriginals, `${name}-pieces-lying`), this.piecePose.floatsPerRow, sizes.lying),
    };
  }

  get layers(): readonly PoseLayer[] {
    return [this.ragdolls.flying, this.ragdolls.lying, this.pieces.flying, this.pieces.lying];
  }

  dispose(): void {
    const skeleton = this.pieceOriginals[0]?.skeleton;
    const materials = this.pieceOriginals.map((mesh) => mesh.material);
    for (const layer of this.layers) layer.dispose();
    for (const material of materials) material?.dispose();
    skeleton?.dispose();
  }
}
