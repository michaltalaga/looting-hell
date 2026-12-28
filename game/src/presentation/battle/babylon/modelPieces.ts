import type { Mesh, TransformNode } from "@babylonjs/core";
import { VertexBuffer } from "@babylonjs/core";
import { Matrix, spotIn } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";

/** A mesh of a model as made: its name, its place in the model, and its corners there. */
export interface ModelPiece {
  readonly name: string;
  readonly local: Matrix;
  readonly corners: readonly Vector3[];
}

/** A mesh's name as the model gave it: glTF splits a mesh of several materials into primitives. */
export function partName(mesh: { readonly name: string }): string {
  return mesh.name.replace(/^.*? /, "").split("_primitive")[0]?.split(".")[0] ?? mesh.name;
}

/** The meshes of a model under its root, each with its name, its place there without the root's mirror, and its corners so placed. */
export function piecesOf(root: TransformNode): readonly (ModelPiece & { readonly mesh: Mesh })[] {
  const rootInverse = Matrix.Invert(root.computeWorldMatrix(true));
  return (root.getChildMeshes(false) as Mesh[]).filter((mesh) => mesh.getTotalVertices() > 0).map((mesh) => {
    const local = Matrix.of(mesh.computeWorldMatrix(true)).multiply(rootInverse);
    return { mesh, name: partName(mesh), local, corners: cornersOf(mesh, local) };
  });
}

function cornersOf(mesh: Mesh, place: Matrix): Vector3[] {
  const places = mesh.getVerticesData(VertexBuffer.PositionKind) ?? [];
  return Array.from({ length: places.length / 3 }, (_, index) => spotIn(Vector3.FromArray(places, index * 3), place));
}
