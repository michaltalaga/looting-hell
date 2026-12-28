import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";

/** How a weapon is tilted in its picture, in radians, its business end up: a long one then fills a square place best. */
const TILT = Math.PI / 4;

/**
 * How to turn a thing to the camera so that it is seen from its broad side, from the grip at the lower left to its far
 * end at the upper right, with what stands out most from the grip, such as a blade, below. `corners` are the thing's as
 * it is modelled, about its grip.
 */
export function laidAcross(corners: readonly Vector3[]): Quaternion {
  const reach = [0, 1, 2].map((axis) => reachAlong(corners, axis));
  const [long = 0, broad = 1, thin = 2] = [0, 1, 2].sort((a, b) => lengthOf(reach[b]) - lengthOf(reach[a]));
  // Each axis of the thing, and which way of the picture it is to point.
  const ways = [Vector3.Zero(), Vector3.Zero(), Vector3.Zero()];
  ways[long] = new Vector3(furtherSide(reach[long]), 0, 0);
  ways[broad] = new Vector3(0, -furtherSide(reach[broad]), 0);
  // The third is what the other two leave it, or the thing would be mirrored.
  ways[thin] = thin === (long + 2) % 3 ? Vector3.Cross(ways[long], ways[broad]) : Vector3.Cross(ways[broad], ways[long]);
  const [x, y, z] = ways as [Vector3, Vector3, Vector3];
  const turned = Quaternion.FromRotationMatrix(Matrix.FromValues(x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, 0, 0, 0, 1));
  return Quaternion.RotationAxis(Vector3.Forward(), TILT).multiply(turned);
}

type Reach = readonly [number, number];

/** How far the corners go either way along one axis. */
function reachAlong(corners: readonly Vector3[], axis: number): Reach {
  const at = corners.map((corner) => corner.asArray()[axis] ?? 0);
  return [at.reduce((least, value) => Math.min(least, value), Infinity), at.reduce((most, value) => Math.max(most, value), -Infinity)];
}

const lengthOf = ([from, to]: Reach = [0, 0]): number => to - from;
const furtherSide = ([from, to]: Reach = [0, 0]): number => (to >= -from ? 1 : -1);
