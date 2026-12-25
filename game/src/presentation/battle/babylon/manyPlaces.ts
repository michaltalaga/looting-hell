import { Matrix } from "@babylonjs/core";
import type { AssetContainer, Mesh, TransformNode } from "@babylonjs/core";

const FLOATS_PER_MATRIX = 16;

/** A model standing in many places. */
export interface ModelInPlaces {
  readonly root: TransformNode | null;
  readonly meshes: readonly Mesh[];
}

/** Puts a model in every one of these places, each of its meshes drawn in one go for all of them, and dressed once. */
export function modelAtAll(model: AssetContainer, name: string, places: readonly Matrix[], dress: (mesh: Mesh) => void): ModelInPlaces {
  const copy = model.instantiateModelsToScene((part) => `${name} ${part}`, false, { doNotInstantiate: true });
  for (const group of copy.animationGroups) group.dispose();
  const root = (copy.rootNodes[0] as TransformNode | undefined) ?? null;
  const meshes = (root?.getChildMeshes(false) ?? []).filter((mesh) => mesh.getTotalVertices() > 0) as Mesh[];
  for (const mesh of meshes) {
    // The model's own matrix keeps glTF's mirror; each copy only adds where it stands.
    const world = mesh.computeWorldMatrix(true).clone();
    const inverse = Matrix.Invert(world);
    dress(mesh);
    drawAtAll(mesh, places.map((place) => world.multiply(place).multiply(inverse)));
  }
  return { root, meshes };
}

/** Draws a mesh in one go in every one of these places. */
export function drawAtAll(mesh: Mesh, places: readonly Matrix[]): void {
  const buffer = new Float32Array(places.length * FLOATS_PER_MATRIX);
  places.forEach((place, index) => place.copyToArray(buffer, index * FLOATS_PER_MATRIX));
  mesh.thinInstanceSetBuffer("matrix", buffer, FLOATS_PER_MATRIX, true);
  mesh.thinInstanceRefreshBoundingInfo(false);
  mesh.isPickable = false;
}
