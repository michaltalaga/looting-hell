import type { AssetContainer, Mesh, TransformNode } from "@babylonjs/core";
import type { Place } from "../../space/matrix";
import { Matrix } from "../../space/matrix";

const FLOATS_PER_MATRIX = 16;

/** A model standing in many places. */
export interface ModelInPlaces {
  readonly root: TransformNode | null;
  readonly meshes: readonly Mesh[];
  /** Stands it in as many other places, where it was made to move. */
  readonly moveTo: (places: readonly Place[]) => void;
}

/** Puts a model in every one of these places, each of its meshes drawn in one go for all of them, and dressed once. */
export function modelAtAll(model: AssetContainer, name: string, places: readonly Place[], dress: (mesh: Mesh) => void, moves = false): ModelInPlaces {
  const copy = model.instantiateModelsToScene((part) => `${name} ${part}`, false, { doNotInstantiate: true });
  for (const group of copy.animationGroups) group.dispose();
  const root = (copy.rootNodes[0] as TransformNode | undefined) ?? null;
  const meshes = (root?.getChildMeshes(false) ?? []).filter((mesh) => mesh.getTotalVertices() > 0) as Mesh[];
  const moving = meshes.map((mesh) => {
    // Where the copies stand is kept with a mesh's shape, which every other copy of the model shares, such as one held in a hand.
    mesh.makeGeometryUnique();
    // The model's own matrix keeps glTF's mirror; each copy only adds where it stands.
    const world = Matrix.of(mesh.computeWorldMatrix(true).clone());
    const inverse = Matrix.Invert(world);
    const ownPlaces = (all: readonly Place[]) => all.map((place) => world.multiply(place).multiply(inverse));
    dress(mesh);
    const move = drawAtAll(mesh, ownPlaces(places), moves);
    return (all: readonly Place[]) => move(ownPlaces(all));
  });
  return { root, meshes, moveTo: (all) => moving.forEach((move) => move(all)) };
}

/** Draws a mesh in one go in every one of these places. One that moves can be drawn in as many others later, by what this gives back. */
export function drawAtAll(mesh: Mesh, places: readonly Place[], moves = false): (places: readonly Place[]) => void {
  const buffer = new Float32Array(places.length * FLOATS_PER_MATRIX);
  const fill = (all: readonly Place[]) => all.forEach((place, index) => buffer.set(place.m, index * FLOATS_PER_MATRIX));
  fill(places);
  mesh.thinInstanceSetBuffer("matrix", buffer, FLOATS_PER_MATRIX, !moves);
  mesh.isPickable = false;
  // Its bounds would be those of where it was first.
  if (moves) mesh.alwaysSelectAsActiveMesh = true;
  else mesh.thinInstanceRefreshBoundingInfo(false);
  return (all) => {
    fill(all);
    mesh.thinInstanceBufferUpdated("matrix");
  };
}
