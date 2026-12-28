import type { AbstractMesh } from "@babylonjs/core";
import { Ray, Vector3 } from "@babylonjs/core";
import { engineVector } from "../../../src/presentation/battle/babylon/engineSpace";
import type { Spot } from "../../../src/presentation/space/vector3";
import { everyPlaceOf } from "./solids";

/** So many sides are looked to for walls. */
const SIDES = 8;

/** The faces of what stands within reach of a spot, to ask how near something there comes to them. */
export class NearFaces {
  private readonly faces: readonly (readonly [Vector3, Vector3, Vector3])[];
  private readonly reach: number;

  constructor(meshes: readonly AbstractMesh[], at: Spot, reach: number) {
    this.reach = reach;
    this.faces = meshes.flatMap((mesh) => {
      const [corners, faces] = [mesh.getVerticesData("position"), mesh.getIndices()];
      if (!corners || !faces) return [];
      return everyPlaceOf(mesh).flatMap((world) => {
        const placed = Array.from({ length: corners.length / 3 }, (_, corner) => Vector3.TransformCoordinates(Vector3.FromArray(corners, corner * 3), world));
        return Array.from({ length: faces.length / 3 }, (_, face) => [placed[faces[face * 3]!]!, placed[faces[face * 3 + 1]!]!, placed[faces[face * 3 + 2]!]!] as const).filter((face) => comesNear(face, at, reach));
      });
    });
  }

  /** How far the nearest face is from a spot, in metres. */
  awayFrom(spot: Spot): number {
    return Math.min(this.reach, ...this.faces.map(([a, b, c]) => Vector3.ProjectOnTriangleToRef(engineVector(spot), a, b, c, ON_IT)));
  }

  /** How far the first wall is to each side of a spot, in metres, or infinitely far where there is none within reach. */
  wallsRound(spot: Spot): readonly number[] {
    return Array.from({ length: SIDES }, (_, side) => {
      const turn = (side / SIDES) * 2 * Math.PI;
      const ray = new Ray(engineVector(spot), new Vector3(Math.sin(turn), 0, Math.cos(turn)), this.reach);
      return Math.min(...this.faces.map(([a, b, c]) => ray.intersectsTriangle(a, b, c)?.distance ?? Infinity).filter((away) => away >= 0));
    });
  }
}

const ON_IT = new Vector3();

/** Whether the box round a face comes within reach of a spot. */
const comesNear = (face: readonly Vector3[], at: Spot, reach: number): boolean => (["x", "y", "z"] as const).every((axis) => Math.min(...face.map((corner) => corner[axis])) < at[axis] + reach && Math.max(...face.map((corner) => corner[axis])) > at[axis] - reach);
