import { Matrix, spotIn } from "../space/matrix";
import type { Quaternion } from "../space/quaternion";
import { Vector3 } from "../space/vector3";
import type { HeldModel } from "./heldModel";

/** Whatever hangs from a figure's bones is mirrored, and so is what is let go of. */
const MIRRORED = Matrix.Scaling(1, 1, -1);

/** A thing that hangs from nobody's bone, such as a relic on its way into the chest, drawn as many times over as is asked for. */
export class LooseThing {
  private readonly model: Pick<HeldModel, "pieces" | "corners">;

  constructor(model: Pick<HeldModel, "pieces" | "corners">) {
    this.model = model;
  }

  /** One more of it, there and turned so, drawn as many times larger along each of its own axes as `large` says. */
  add(at: Vector3, turned: Quaternion, large?: Vector3): void {
    this.addIn(looseIn(at, turned, large));
  }

  /** One more of it, in a place of its own, mirrored as whatever somebody holds is. */
  addIn(place: Matrix): void {
    for (const piece of this.model.pieces) piece.draw(piece.local.multiply(place));
  }

  /** Its corners as it is made, for whoever works out where it may lie. */
  get corners(): readonly Vector3[] {
    return this.model.corners;
  }

  /** Every corner of one that is there and turned so, and as large. */
  cornersOf(at: Vector3, turned: Quaternion, large?: Vector3): readonly Vector3[] {
    const place = looseIn(at, turned, large);
    return this.model.corners.map((corner) => spotIn(corner, place));
  }
}

/** The place of a thing that is there, turned so and drawn this large, or along each of its own axes. */
export const looseIn = (at: Vector3, turned: Quaternion, large: number | Vector3 = 1): Matrix => MIRRORED.multiply(Matrix.Compose(typeof large === "number" ? new Vector3(large, large, large) : large, turned, at));
