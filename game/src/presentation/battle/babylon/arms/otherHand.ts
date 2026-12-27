import { Matrix, Vector3 } from "@babylonjs/core";
import type { TransformNode } from "@babylonjs/core";
import { shareOf } from "../../../../domain/shares";
import { placeAnew } from "../placeAnew";

/** A thing is in a hand when it is this near to the hand's middle, and isn't when it is this far from it, in metres. */
const IN_HAND = 0.04;
const NOT_IN_HAND = 0.1;

/** A hand's middle, and the bone that things in it hang from, wherever a move has that bone. */
export interface Holding {
  readonly fist: Vector3;
  readonly holds: TransformNode;
}

/**
 * Keeps what hangs from one hand's bone but is in the other hand with that other one, as arms are moved: a bow hangs from the
 * right hand's bone, as every weapon does, and is held in the left.
 */
export class OtherHand {
  private readonly moved = new Map<TransformNode, { readonly before: Vector3; readonly after: Vector3 }>();

  /** Takes back where things were moved to last, for the bones that no move has placed since. */
  letBack(): void {
    const left = [...this.moved].filter(([bone, { after }]) => bone.position.equals(after));
    for (const [bone, { before }] of left) bone.position = before;
    this.moved.clear();
    placeAnew(left.map(([bone]) => bone));
  }

  /** Puts back in their hands things that were in the other one, given both hands as they were before they were moved and as they are now, and where the things were. */
  follow(before: readonly Holding[], places: readonly Vector3[], now: readonly Holding[]): void {
    for (const [index, { holds }] of before.entries()) {
      const [own, other] = [index, 1 - index];
      const [place, was, is] = [places[index], before[other], now[other]];
      if (!place || !was || !is) continue;
      const share = near(place, was.fist) * (1 - near(place, (before[own] as Holding).fist));
      if (share === 0) continue;
      const wanted = Vector3.Lerp(holds.getAbsolutePosition(), place.add(is.fist).subtractInPlace(was.fist), share);
      const above = (holds.parent as TransformNode).getWorldMatrix();
      const after = Vector3.TransformCoordinates(wanted, Matrix.Invert(above));
      this.moved.set(holds, { before: holds.position.clone(), after });
      holds.position = after.clone();
      placeAnew([holds]);
    }
  }
}

/** How far a thing is in a hand, from 0 to 1. */
function near(place: Vector3, fist: Vector3): number {
  return shareOf(Vector3.Distance(place, fist), NOT_IN_HAND, IN_HAND);
}
