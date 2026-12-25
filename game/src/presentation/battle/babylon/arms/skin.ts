import { Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Matrix, TransformNode } from "@babylonjs/core";

/** Bones that move one corner of a mesh, at most, and the corners of a triangle. */
const INFLUENCES = 4;
const CORNERS = 3;

/** A bone, and what takes a point of the body as it is modelled into the bone's own axes. */
export interface Joint {
  readonly name: string;
  readonly node: TransformNode;
  readonly toBone: Matrix;
}

/** How much of a point a bone moves. */
export interface Share {
  readonly joint: Joint;
  readonly share: number;
}

/** A point of a body's flesh or clothes as it is modelled, standing, and the bones that move it. */
export interface SkinPoint {
  readonly at: Vector3;
  readonly shares: readonly Share[];
}

/** Points all over a body's flesh and clothes: the corners of its meshes and the middle of each triangle, as one may be large. */
export function skinOf(meshes: readonly AbstractMesh[]): readonly SkinPoint[] {
  return meshes.flatMap((mesh) => {
    const corners = cornersOf(mesh);
    const indices = mesh.getIndices() ?? [];
    const middles = Array.from({ length: Math.floor(indices.length / CORNERS) }, (_, triangle) => middleOf([0, 1, 2].flatMap((corner) => corners[indices[triangle * CORNERS + corner] ?? 0] ?? [])));
    return [...corners, ...middles];
  });
}

/** The share of a point that the bones of these names move. */
export function movedBy({ shares }: SkinPoint, bones: RegExp): number {
  return shares.reduce((sum, { joint, share }) => (bones.test(joint.name) ? sum + share : sum), 0);
}

function cornersOf(mesh: AbstractMesh): readonly SkinPoint[] {
  const [places, movers, weights] = [mesh.getPositionData(false, true), mesh.getVerticesData("matricesIndices"), mesh.getVerticesData("matricesWeights")];
  if (!places || !movers || !weights || !mesh.skeleton) return [];
  const joints = new Map(mesh.skeleton.bones.flatMap((bone) => {
    const node = bone.getTransformNode();
    return node ? [[bone.getIndex(), { name: bone.name, node, toBone: bone.getAbsoluteInverseBindMatrix() }] as const] : [];
  }));
  return Array.from({ length: places.length / 3 }, (_, corner) => {
    const shares: Share[] = [];
    for (let place = corner * INFLUENCES; place < (corner + 1) * INFLUENCES; place += 1) {
      const [joint, share] = [joints.get(movers[place] ?? 0), weights[place] ?? 0];
      if (joint && share > 0) shares.push({ joint, share });
    }
    return { at: Vector3.FromArray(places, corner * 3), shares };
  });
}

/** The middle of a triangle, moved as its corners are, taken together. */
function middleOf(corners: readonly SkinPoint[]): SkinPoint {
  const at = corners.reduce((sum, corner) => sum.addInPlace(corner.at), new Vector3()).scaleInPlace(1 / corners.length);
  const shares = new Map<Joint, number>();
  for (const { joint, share } of corners.flatMap((corner) => corner.shares)) shares.set(joint, (shares.get(joint) ?? 0) + share / corners.length);
  return { at, shares: [...shares].map(([joint, share]) => ({ joint, share })) };
}
