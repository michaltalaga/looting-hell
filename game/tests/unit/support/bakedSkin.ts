import type { AbstractMesh, IBakedVertexAnimationManager } from "@babylonjs/core";
import { Matrix, Vector3 } from "@babylonjs/core";
import type { BakedPart } from "../../../src/presentation/battle/babylon/bakedPart";
import { engineMatrix } from "../../../src/presentation/battle/babylon/engineSpace";
import type { Body } from "../../../src/presentation/figures/body";

const INFLUENCES = [0, 1, 2, 3];

/** A point of a body's skin or clothes, and which bones move it by how much. */
export interface SkinPoint {
  /** Where it is as it is drawn in a row of the body's clips. */
  readonly at: (row: number) => Vector3;
  readonly shares: ReadonlyMap<string, number>;
}

/** Three points of a body with a face between them. */
export type SkinFace = readonly [SkinPoint, SkinPoint, SkinPoint];

/** Every point of a body's skin and clothes, of the parts shown, as the graphics card puts it. */
export const skinOf = (body: Body, show: readonly string[]): readonly SkinPoint[] => partsOf(body, show).flatMap((part) => pointsOf(part));

/** The faces between those points. */
export function facesOf(body: Body, show: readonly string[]): readonly SkinFace[] {
  return partsOf(body, show).flatMap((part) => {
    const [points, corners] = [pointsOf(part), part.mesh.getIndices()!];
    return Array.from({ length: corners.length / 3 }, (_, face) => [0, 1, 2].map((corner) => points[corners[face * 3 + corner]!]!) as unknown as SkinFace);
  });
}

const partsOf = ({ parts }: Body, show: readonly string[]) => (parts as readonly BakedPart[]).filter(({ name }) => show.includes(name));

/** A mesh's corners in its own space, as the graphics card moves them in the one row it is shown in; as made for a mesh that has no rows. */
export function cornersShown(mesh: AbstractMesh): readonly Vector3[] {
  const player = mesh.bakedVertexAnimationManager;
  if (player) return movedBy(mesh, player).map(({ at }) => at(player.animationParameters.y));
  const corners = mesh.getVerticesData("position")!;
  return Array.from({ length: corners.length / 3 }, (_, corner) => Vector3.FromArray(corners, corner * 3));
}

function pointsOf({ mesh, world }: BakedPart): readonly SkinPoint[] {
  const names = new Map((mesh.skeleton?.bones ?? []).map((bone) => [bone.getIndex(), bone.name.replace(/^baked /, "")]));
  return movedBy(mesh, mesh.bakedVertexAnimationManager!).map(({ at, movers }) => ({
    at: (row) => Vector3.TransformCoordinates(at(row), engineMatrix(world)),
    shares: new Map(movers.map(({ bone, share }) => [names.get(bone) ?? "", share])),
  }));
}

/** Every corner of a mesh with the bones that move it and where they put it in a row, in the mesh's own space. */
function movedBy(mesh: AbstractMesh, manager: IBakedVertexAnimationManager) {
  const texture = manager.texture!;
  const recorded = texture.getInternalTexture()!._bufferView as Float32Array;
  const floats = texture.getSize().width * 4;
  const [corners, bones, weights] = ["position", "matricesIndices", "matricesWeights"].map((kind) => mesh.getVerticesData(kind)!) as [Float32Array, Float32Array, Float32Array];
  return Array.from({ length: corners.length / 3 }, (_, corner) => {
    const modelled = Vector3.FromArray(corners, corner * 3);
    const movers = INFLUENCES.map((place) => ({ bone: bones[corner * 4 + place]!, share: weights[corner * 4 + place]! })).filter(({ share }) => share > 0);
    const at = (row: number) => movers.reduce((sum, { bone, share }) => sum.addInPlace(Vector3.TransformCoordinates(modelled, Matrix.FromArray(recorded, row * floats + bone * 16)).scaleInPlace(share)), new Vector3());
    return { at, movers };
  });
}
