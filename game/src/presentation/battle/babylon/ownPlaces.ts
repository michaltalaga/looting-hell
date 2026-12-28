import type { Geometry, Mesh } from "@babylonjs/core";

/** Whose copies' places are kept with a shape. */
const KEPT_FOR = new WeakMap<Geometry, Mesh>();

/**
 * Has a mesh that is drawn many times over keep to itself where its copies stand. Babylon keeps that with a mesh's shape, and
 * all copies of a model share one: a painting in somebody's arms would be drawn where another one lies. The first mesh of a
 * shape keeps it, any other gets one of its own.
 */
export function keepsOwnPlaces(mesh: Mesh): void {
  const keeper = mesh.geometry && KEPT_FOR.get(mesh.geometry);
  if (keeper && keeper !== mesh) {
    mesh.makeGeometryUnique();
    // What is kept for each of the other's copies has come along.
    for (const kind of mesh.getVerticesDataKinds()) if (mesh.getVertexBuffer(kind)?.getIsInstanced()) mesh.removeVerticesData(kind);
  }
  if (mesh.geometry) KEPT_FOR.set(mesh.geometry, mesh);
}
