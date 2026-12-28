import type { BaseTexture } from "@babylonjs/core";
import type { Matrix } from "../../space/matrix";
import { spotIn } from "../../space/matrix";
import type { BakedBody, BodyPart } from "./bakedBody";
import { clipName } from "./bakedBody";
import type { HeldBody } from "./bodyRows";

/** Bones that move one corner of a mesh, at most. */
const INFLUENCES = 4;
const FLOATS_PER_MATRIX = 16;
/** No more corners of a body are looked at than about this many: they stand a finger's breadth apart then, and each pose is measured in a moment. */
const ENOUGH = 3000;
/** A corner is a bone's own where that moves it by more than this share. */
const HALF = 0.5;

/** The corners of one part of a body as it is modelled, the bones that move each, and how much. */
interface PartPoints {
  readonly corners: ArrayLike<number>;
  readonly bones: ArrayLike<number>;
  readonly weights: ArrayLike<number>;
  readonly world: Matrix;
  readonly texture: BaseTexture | null;
}

/** Points all over a body's flesh and clothes, wherever it is held. Like the graphics card, it goes by the bones as they were recorded, so it is where the body is seen. */
export class BodyPoints {
  private readonly body: BakedBody;
  private readonly parts: readonly PartPoints[];
  /** Every so many corners one is looked at. */
  private readonly every: number;
  /** The numbers of the bones whose flesh is left out. */
  private readonly left: ReadonlySet<number>;

  /** `show`: the names of the body's parts that are drawn; `but`: the names of bones whose flesh is left out. */
  constructor(body: BakedBody, show: readonly string[], but?: RegExp) {
    this.body = body;
    this.left = new Set(but ? body.skeleton.bones.filter(({ name }) => but.test(clipName(name))).map((bone) => bone.getIndex()) : []);
    this.parts = body.parts.filter(({ name }) => show.includes(name)).flatMap(pointsOf);
    this.every = Math.max(1, Math.floor(this.parts.reduce((sum, { corners }) => sum + corners.length / 3, 0) / ENOUGH));
  }

  /** Where they all are as the body is held, three numbers each. */
  as(held: HeldBody): readonly number[] {
    return this.parts.flatMap(({ corners, bones, weights, world, texture }) => {
      const matrices = this.body.rows.bonesOf(held, texture);
      const places: number[] = [];
      for (let corner = 0; corner * 3 < corners.length; corner += this.every) {
        const [x, y, z] = [corners[corner * 3], corners[corner * 3 + 1], corners[corner * 3 + 2]] as [number, number, number];
        let [sumX, sumY, sumZ] = [0, 0, 0];
        let leftOut = 0;
        for (let mover = corner * INFLUENCES; mover < (corner + 1) * INFLUENCES; mover += 1) {
          const share = weights[mover] as number;
          const at = (bones[mover] as number) * FLOATS_PER_MATRIX;
          const along = (axis: number) => x * matrices[at + axis]! + y * matrices[at + 4 + axis]! + z * matrices[at + 8 + axis]! + matrices[at + 12 + axis]!;
          if (share > 0) [sumX, sumY, sumZ] = [sumX + share * along(0), sumY + share * along(1), sumZ + share * along(2)];
          if (this.left.has(bones[mover] as number)) leftOut += share;
        }
        if (leftOut > HALF) continue;
        const spot = spotIn({ x: sumX, y: sumY, z: sumZ }, world);
        places.push(spot.x, spot.y, spot.z);
      }
      return places;
    });
  }
}

const READ = new WeakMap<BakedBody, Map<string, BodyPoints>>();

/** The points of a body with these parts shown, read off its meshes once. */
export function bodyPointsOf(body: BakedBody, show: readonly string[], but?: RegExp): BodyPoints {
  const known = READ.get(body) ?? new Map<string, BodyPoints>();
  READ.set(body, known);
  const key = `${show.join()} ${but?.source ?? ""}`;
  const points = known.get(key) ?? new BodyPoints(body, show, but);
  known.set(key, points);
  return points;
}

function pointsOf({ mesh, world, manager }: BodyPart): readonly PartPoints[] {
  const [corners, bones, weights] = ["position", "matricesIndices", "matricesWeights"].map((kind) => mesh.getVerticesData(kind));
  return corners && bones && weights ? [{ corners, bones, weights, world, texture: manager.texture }] : [];
}
