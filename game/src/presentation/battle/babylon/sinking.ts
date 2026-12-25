import { Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Skeleton, TransformNode } from "@babylonjs/core";

/** What is thinner than this share of a body's thickest part, such as fingers, toes and the end of a tail, bears none of its weight: it may go into the ground. */
const BEARS = 0.3;
/** Bones that only say where things are held. */
const SOCKET = "socket_";
const CORNERS = 3;

/** A joint that a body can lie on, and how thick the body is round it, in metres. */
interface Bearing {
  readonly node: TransformNode;
  readonly thick: number;
}

/**
 * Measures a body as it is modelled, standing; the function it gives says how deep in the ground the body is as it is held
 * at that moment, in metres. Moves are made for other bodies, of another size and wearing nothing, so one lying or
 * kneeling would sink in by as much as it is thicker. It is measured on the model itself, so a new body, garment or move
 * needs nothing said about it. What counts is how near the skin comes to a joint: a skirt or a cloak spread wide lifts nobody.
 */
export function sinkingOf(skeleton: Skeleton, meshes: readonly AbstractMesh[]): () => number {
  const [first] = meshes;
  if (!first) return () => 0;
  const surface = meshes.flatMap(pointsOf);
  const joints = skeleton.bones.flatMap((bone) => {
    const node = bone.getTransformNode();
    if (!node || bone.name.startsWith(SOCKET)) return [];
    const at = Vector3.TransformCoordinates(bone.getAbsoluteInverseBindMatrix().clone().invert().getTranslation(), first.getWorldMatrix());
    // What stands on the ground is no thicker than it is high: the root of the bones lies on it.
    return [{ node, thick: Math.min(nearest(at, surface), Math.max(0, at.y)) }];
  });
  const thickest = Math.max(0, ...joints.map(({ thick }) => thick));
  const bearings: readonly Bearing[] = joints.filter(({ thick }) => thick > 0 && thick >= BEARS * thickest);
  return () => Math.max(0, ...bearings.map(({ node, thick }) => thick - node.getAbsolutePosition().y));
}

/** Points all over a mesh as it is modelled, three numbers each: its corners and the middle of each of its triangles. */
function pointsOf(mesh: AbstractMesh): readonly Float32Array[] {
  const corners = mesh.getPositionData(false, true);
  if (!corners) return [];
  const world = mesh.getWorldMatrix();
  const placed = new Float32Array(corners.length);
  for (let point = 0; point < corners.length; point += 3) Vector3.TransformCoordinatesFromFloatsToRef(corners[point] ?? 0, corners[point + 1] ?? 0, corners[point + 2] ?? 0, world, SCRATCH).toArray(placed, point);
  const indices = mesh.getIndices() ?? [];
  const middles = new Float32Array(indices.length);
  for (let index = 0; index < indices.length; index += 1) {
    const triangle = index - (index % CORNERS);
    for (let axis = 0; axis < 3; axis += 1) middles[triangle + axis] = (middles[triangle + axis] ?? 0) + (placed[(indices[index] ?? 0) * 3 + axis] ?? 0) / CORNERS;
  }
  return [placed, middles];
}

const SCRATCH = new Vector3();

/** How far the nearest of these points is, in metres. */
function nearest({ x, y, z }: Vector3, surface: readonly Float32Array[]): number {
  let least = Infinity;
  for (const points of surface) {
    for (let point = 0; point < points.length; point += 3) {
      least = Math.min(least, ((points[point] ?? 0) - x) ** 2 + ((points[point + 1] ?? 0) - y) ** 2 + ((points[point + 2] ?? 0) - z) ** 2);
    }
  }
  return Math.sqrt(least);
}
