import { Matrix, Quaternion, TransformNode } from "@babylonjs/core";
import type { Vector3 } from "@babylonjs/core";
import { placeAnew } from "./placeAnew";

/** A bone and all that hangs from it, bent otherwise than a move has them until that is taken back. */
export class BentBones {
  /** Each after what it hangs from. */
  private readonly hanging: readonly TransformNode[];
  /** How its bones were turned before they were bent, and how that left them. */
  private readonly turned = new Map<TransformNode, { readonly before: Quaternion; readonly after: Quaternion }>();

  constructor(first: TransformNode) {
    this.hanging = [first, ...first.getDescendants(false).filter((node) => node instanceof TransformNode)];
  }

  /** Turns a bone so that it is turned as `world` says while what it hangs from is turned as `above` says. */
  turn(bone: TransformNode, world: Matrix, above: Matrix): void {
    const before = this.turned.get(bone)?.before ?? bone.rotationQuaternion?.clone() ?? Quaternion.Identity();
    const after = new Quaternion();
    world.multiply(Matrix.Invert(above)).decompose(undefined, after);
    this.turned.set(bone, { before, after });
    bone.rotationQuaternion = after.clone();
  }

  /** Has all of them where they are now. */
  place(): void {
    placeAnew(this.hanging);
  }

  /** Takes back how they were bent last, for the bones that no move has turned since. */
  letBack(): void {
    const left = [...this.turned].filter(([bone, { after }]) => bone.rotationQuaternion?.equals(after));
    for (const [bone, { before }] of left) bone.rotationQuaternion = before;
    this.turned.clear();
    if (left.length > 0) this.place();
  }
}

/** The shortest turn from one way to another. */
export function turnFrom(one: Vector3, other: Vector3): Matrix {
  return Quaternion.FromUnitVectorsToRef(one.normalize(), other.normalize(), new Quaternion()).toRotationMatrix(new Matrix());
}
