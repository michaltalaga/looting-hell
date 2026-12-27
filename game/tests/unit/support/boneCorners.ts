import { Vector3, VertexBuffer } from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";

/** Corners go with a bone for more than this share where they are part of it. */
const MOSTLY = 0.5;

/** The corners of a model, as it was made, that go with one of these bones. */
export function cornersOn(meshes: readonly AbstractMesh[], bones: ReadonlySet<string>): readonly Vector3[] {
  return meshes.flatMap((mesh) => {
    const read = (kind: string) => mesh.getVerticesData(kind) ?? [];
    const [places, joints, shares] = [read(VertexBuffer.PositionKind), read(VertexBuffer.MatricesIndicesKind), read(VertexBuffer.MatricesWeightsKind)];
    const goesWithThem = (corner: number) => [0, 1, 2, 3].reduce((sum, at) => sum + (bones.has(mesh.skeleton?.bones[joints[corner * 4 + at]!]?.name ?? "") ? shares[corner * 4 + at]! : 0), 0) > MOSTLY;
    return Array.from({ length: places.length / 3 }, (_, corner) => corner).filter(goesWithThem).map((corner) => Vector3.FromArray(places, corner * 3));
  });
}
