import type { AbstractMesh } from "@babylonjs/core";
import { spotsIn } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";

/** A thing's outline is known from its furthest points in these directions, spread evenly all round: fewer do for a small thing, of which there may be many. */
const DIRECTIONS = { large: spread(96), small: spread(24) } as const;

/** The points of these meshes furthest out on every side, in the world: few, yet from anywhere they are seen as far apart as the whole thing. */
export function furthestOut(meshes: readonly AbstractMesh[], size: keyof typeof DIRECTIONS = "large"): readonly Vector3[] {
  const furthest = DIRECTIONS[size].map((direction) => ({ direction, reach: -Infinity, point: Vector3.Zero() }));
  for (const mesh of meshes) {
    const corners = spotsIn(mesh.getVerticesData("position") ?? [], mesh.computeWorldMatrix(true));
    for (let at = 0; at < corners.length; at += 3) {
      for (const side of furthest) {
        const reach = (corners[at] as number) * side.direction.x + (corners[at + 1] as number) * side.direction.y + (corners[at + 2] as number) * side.direction.z;
        if (reach <= side.reach) continue;
        side.reach = reach;
        side.point = Vector3.FromArray(corners, at);
      }
    }
  }
  const points = furthest.filter(({ reach }) => reach > -Infinity).map(({ point: at }) => at);
  return points.filter((one, index) => points.findIndex(({ x, y, z }) => x === one.x && y === one.y && z === one.z) === index);
}

/** This many directions spread evenly over a ball, along a spiral from its top to its bottom. */
function spread(count: number): readonly Vector3[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, index) => {
    const up = 1 - (2 * index + 1) / count;
    const out = Math.sqrt(1 - up * up);
    return new Vector3(Math.cos(index * golden) * out, up, Math.sin(index * golden) * out);
  });
}
