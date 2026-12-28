import type { Mesh } from "@babylonjs/core";
import { Matrix, Vector3 } from "@babylonjs/core";
import { bodyPointsOf } from "../../../src/presentation/battle/babylon/bodyPoints";
import { engineMatrix } from "../../../src/presentation/battle/babylon/engineSpace";
import type { CampPose } from "../../../src/presentation/camp/babylon/band/campPose";
import type { CampStage } from "../../../src/presentation/camp/babylon/campStage";
import { groundUnderfoot } from "../../../src/presentation/camp/babylon/roadLand";
import type { RoadPlan } from "../../../src/presentation/camp/road/roadPlan";

/** How high something has to be for somebody to walk into it, in metres: legs step over lower things, and heads go under higher ones. */
const IN_THE_WAY = { from: 0.45, to: 1.6 } as const;

/** A point of something that stands in the camp, and the name of its mesh. */
export interface Solid {
  readonly x: number;
  readonly z: number;
  readonly of: string;
}

/** The points of what stands in the camp, or of some of it by the names of its meshes, that somebody could walk into, near a place: all within a metre of it, and a few further off. */
export function solidsOf(stage: CampStage, plan: RoadPlan, isAsked: (name: string) => boolean = () => true): (x: number, z: number) => readonly Solid[] {
  const squares = new Map<string, Solid[]>();
  const key = (x: number, z: number) => `${Math.floor(x)} ${Math.floor(z)}`;
  for (const mesh of (stage.models.drawn as readonly Mesh[]).filter(({ name }) => isAsked(name))) {
    const corners = mesh.getVerticesData("position") ?? [];
    const copies = mesh.thinInstanceCount > 0 ? mesh.thinInstanceGetWorldMatrices() : [Matrix.Identity()];
    for (const copy of copies) {
      const world = copy.multiply(mesh.computeWorldMatrix(true));
      for (let corner = 0; corner < corners.length; corner += 3) {
        const point = Vector3.TransformCoordinates(Vector3.FromArray(corners, corner), world);
        const up = point.y - groundUnderfoot(plan, point);
        if (up < IN_THE_WAY.from || up > IN_THE_WAY.to) continue;
        const solid = { x: point.x, z: point.z, of: mesh.name };
        const square = squares.get(key(point.x, point.z));
        if (square) square.push(solid);
        else squares.set(key(point.x, point.z), [solid]);
      }
    }
  }
  return (x, z) => [-1, 0, 1].flatMap((across) => [-1, 0, 1].flatMap((ahead) => squares.get(key(x + across, z + ahead)) ?? []));
}

/** The points of somebody's body, clothes and all, that somebody else could walk into. */
export function solidsOfBody({ figure, body, row, placement }: CampPose, of: string): readonly Solid[] {
  const points = bodyPointsOf(body, figure.show).as(body.rows.read(row));
  const world = engineMatrix(placement);
  const ground = placement.getTranslation().y;
  const solids: Solid[] = [];
  for (let at = 0; at < points.length; at += 3) {
    const { x, y, z } = Vector3.TransformCoordinates(Vector3.FromArray(points, at), world);
    if (y - ground >= IN_THE_WAY.from && y - ground <= IN_THE_WAY.to) solids.push({ x, z, of });
  }
  return solids;
}
