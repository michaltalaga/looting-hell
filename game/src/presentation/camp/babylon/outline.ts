import { Vector3 } from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";

/** A spot in the picture, in pixels. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** A thing's outline is known from its furthest points in these directions, spread evenly all round: fewer do for a small thing, of which there may be many. */
const DIRECTIONS = { large: spread(96), small: spread(24) } as const;

/** The points of these meshes furthest out on every side, in the world: few, yet from anywhere they are seen as far apart as the whole thing. */
export function furthestOut(meshes: readonly AbstractMesh[], size: keyof typeof DIRECTIONS = "large"): readonly Vector3[] {
  const furthest = DIRECTIONS[size].map((direction) => ({ direction, reach: -Infinity, point: Vector3.Zero() }));
  const point = new Vector3();
  for (const mesh of meshes) {
    const corners = mesh.getVerticesData("position") ?? [];
    const world = mesh.computeWorldMatrix(true);
    for (let at = 0; at < corners.length; at += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(corners[at] ?? 0, corners[at + 1] ?? 0, corners[at + 2] ?? 0, world, point);
      for (const side of furthest) {
        const reach = Vector3.Dot(point, side.direction);
        if (reach <= side.reach) continue;
        side.reach = reach;
        side.point.copyFrom(point);
      }
    }
  }
  const points = furthest.filter(({ reach }) => reach > -Infinity).map(({ point: at }) => at);
  return points.filter((one, index) => points.findIndex((other) => other.equals(one)) === index);
}

/** The line drawn tight round these spots, from one of them to the next, with no dents (Andrew's monotone chain). */
export function outlineOf(spots: readonly Spot[]): readonly Spot[] {
  const sorted = spots.toSorted((one, other) => one.x - other.x || one.y - other.y);
  const half = (along: readonly Spot[]) => {
    const line: Spot[] = [];
    for (const spot of along) {
      while (line.length > 1 && turnAt(line.at(-2) as Spot, line.at(-1) as Spot, spot) <= 0) line.pop();
      line.push(spot);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.toReversed())];
}

/** Which way the line from one spot over the next to a third turns: 0 for straight on. */
function turnAt(from: Spot, over: Spot, to: Spot): number {
  return (over.x - from.x) * (to.y - from.y) - (over.y - from.y) * (to.x - from.x);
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
