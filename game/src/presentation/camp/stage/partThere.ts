import { distanceTo } from "../../battle/room/lines";
import type { LoosePart, ModelPart } from "../../engine/thingEngine";
import { boxOf, inThrees } from "../../space/box";
import type { Matrix } from "../../space/matrix";
import { spotIn, spotsIn } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";
import type { GroundPoint } from "../road/ground";
import type { Thing } from "../road/thing";

/** Whatever of a thing lies all higher than this over the ground is over everybody's head, whatever they hold up, in metres. */
const OVER_HEADS = 4;

/** The corners of the box round each part of a model, found once. */
const BOXES = new WeakMap<ModelPart, readonly Vector3[]>();

/** The corners of the box round a part, on its own axes, where they are in its model. */
export function boxIn(part: ModelPart): readonly Vector3[] {
  const found = BOXES.get(part);
  if (found) return found;
  const { min, max } = boxOf(inThrees(part.corners));
  const box = [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => spotIn(new Vector3(x, y, z), part.local))));
  BOXES.set(part, box);
  return box;
}

/** A part of something that stands in the world. */
export class PartThere {
  /** Its corners as they were made, and what its model's file says beside it. */
  readonly corners: ArrayLike<number>;
  readonly notes: unknown;
  /** Where the part's own axes are in the world. */
  readonly at: Matrix;
  /** Lets its corners be moved. */
  readonly loosen: () => LoosePart;
  private readonly part: ModelPart;
  private readonly model: Matrix;

  /** `model`: where its model's axes are in the world. */
  constructor(part: ModelPart, model: Matrix, loosen: () => LoosePart) {
    this.part = part;
    this.model = model;
    this.corners = part.corners;
    this.notes = part.notes;
    this.at = part.local.multiply(model);
    this.loosen = loosen;
  }

  /** The corners of the box round it, in the world: the room it takes, whichever way it is turned. */
  get box(): readonly Vector3[] {
    return boxIn(this.part).map((corner) => spotIn(corner, this.model));
  }

  /** Its corners, in the world but their height over the ground, and those of its faces that one can't go under; of a thing `passed` only somewhere, those near to there. */
  facesOver(underfoot: (at: GroundPoint) => number, passed: Thing["passed"]): { readonly corners: ArrayLike<number>; readonly faces: ArrayLike<number> } {
    const { faces } = this.part;
    const placed = spotsIn(this.corners, this.at);
    for (let corner = 0; corner < placed.length; corner += 3) placed[corner + 1]! -= underfoot({ x: placed[corner] as number, z: placed[corner + 2] as number });
    const isInTheWay = (first: number) => {
      const face = [0, 1, 2].map((side) => Vector3.FromArray(placed, (faces[first + side] ?? 0) * 3));
      const isNear = !passed || distanceTo(passed, { x: middleOf(face, "x"), z: middleOf(face, "z") }) < passed.clear;
      return isNear && face.some(({ y }) => y < OVER_HEADS);
    };
    const inTheWay = Array.from({ length: Math.floor(faces.length / 3) }, (_, face) => isInTheWay(face * 3));
    return { corners: placed, faces: Array.from(faces).filter((_, index) => inTheWay[Math.floor(index / 3)]) };
  }
}

const middleOf = (corners: readonly Vector3[], axis: "x" | "z"): number => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length;
