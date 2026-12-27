import { Matrix, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Skeleton, TransformNode } from "@babylonjs/core";

/** What is thinner than this share of a body's thickest part, such as fingers, toes and the end of a tail, bears none of its weight: it may go into the ground. */
const BEARS = 0.3;
/** Bones that only say where things are held. */
const SOCKET = "socket_";
const CORNERS = 3;

/** A joint of a body, and how thick the body is round it, in metres. */
export interface ThickJoint {
  readonly name: string;
  readonly node: TransformNode;
  /** Where it is as the body is modelled, and what takes a point of the body as it is modelled into the joint's own axes. */
  readonly at: Vector3;
  readonly toJoint: Matrix;
  readonly thick: number;
}

/**
 * Measures a body at every joint as it is modelled, standing. It is measured on the model itself, so a new body, garment or
 * move needs nothing said about it. What counts is how near the skin comes to a joint: a skirt or a cloak spread wide lifts nobody.
 */
export function thickJointsOf(skeleton: Skeleton, meshes: readonly AbstractMesh[]): readonly ThickJoint[] {
  const [first] = meshes;
  if (!first) return [];
  const surface = meshes.flatMap(pointsOf);
  return skeleton.bones.flatMap((bone) => {
    const node = bone.getTransformNode();
    if (!node || bone.name.startsWith(SOCKET)) return [];
    const toJoint = Matrix.Invert(first.getWorldMatrix()).multiply(bone.getAbsoluteInverseBindMatrix());
    const at = Matrix.Invert(toJoint).getTranslation();
    // What stands on the ground is no thicker than it is high: the root of the bones lies on it.
    return [{ name: bone.name, node, at, toJoint, thick: Math.min(nearest(at, surface), Math.max(0, at.y)) }];
  });
}

/**
 * The function it gives says how deep in the ground a body is as it is held at that moment, in metres. Moves are made for
 * other bodies, of another size and wearing nothing, so one lying or kneeling would sink in by as much as it is thicker.
 */
export function sinkingOf(joints: readonly ThickJoint[]): () => number {
  const thickest = Math.max(0, ...joints.map(({ thick }) => thick));
  const bearings = joints.filter(({ thick }) => thick > 0 && thick >= BEARS * thickest);
  return () => Math.max(0, ...bearings.map(({ node, thick }) => thick - node.getAbsolutePosition().y));
}

/** Points all over a mesh as it is modelled, three numbers each: its corners and the middle of each of its triangles. */
function pointsOf(mesh: AbstractMesh): readonly Float32Array[] {
  const placed = cornersOf(mesh);
  const indices = mesh.getIndices() ?? [];
  const middles = new Float32Array(indices.length);
  for (let index = 0; index < indices.length; index += 1) {
    const triangle = index - (index % CORNERS);
    for (let axis = 0; axis < 3; axis += 1) middles[triangle + axis] = (middles[triangle + axis] ?? 0) + (placed[(indices[index] ?? 0) * 3 + axis] ?? 0) / CORNERS;
  }
  return [placed, middles];
}

/** The corners of a mesh as it is modelled, three numbers each. */
export function cornersOf(mesh: AbstractMesh): Float32Array {
  const corners = mesh.getPositionData(false, true) ?? [];
  const world = mesh.getWorldMatrix();
  const placed = new Float32Array(corners.length);
  for (let point = 0; point < corners.length; point += 3) Vector3.TransformCoordinatesFromFloatsToRef(corners[point] ?? 0, corners[point + 1] ?? 0, corners[point + 2] ?? 0, world, SCRATCH).toArray(placed, point);
  return placed;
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
