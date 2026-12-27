import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import type { TransformNode } from "@babylonjs/core";
import { piecesOf } from "../../src/presentation/battle/babylon/modelPieces.ts";
import { Bowstring, PUT_AWAY } from "../../src/presentation/battle/babylon/shots/bowstring.ts";

/**
 * What a weapon shoots, as its figure is held now: the function given shows it only while the move has it in the hand or
 * on the weapon, and pulls the weapon's string to it, as a battle does.
 */
export function loadingOf(weapon: TransformNode, loaded: TransformNode): () => void {
  const pieces = piecesOf(weapon);
  const string = Bowstring.of(pieces);
  // A part of several colours is a mesh for each, under a node that holds the part's place.
  const underNode = pieces.map(({ mesh }) => weapon.computeWorldMatrix(true).multiply(Matrix.Invert(mesh.parent?.computeWorldMatrix(true) ?? Matrix.Identity())));
  const meshes = loaded.getChildMeshes(false);
  return () => {
    const tail = loaded.computeWorldMatrix(true).getTranslation();
    const isThere = tail.y > PUT_AWAY;
    for (const mesh of meshes) mesh.setEnabled(isThere);
    if (!string) return;
    const pulled = string.pulledTo(isThere ? Vector3.TransformCoordinates(tail, Matrix.Invert(weapon.computeWorldMatrix(true))) : null);
    for (const [index, { mesh }] of pieces.entries()) pulled[index]?.multiply(underNode[index] as Matrix).decompose(mesh.scaling, mesh.rotationQuaternion ??= new Quaternion(), mesh.position);
  };
}
