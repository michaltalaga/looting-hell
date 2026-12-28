import type { Skeleton, TransformNode } from "@babylonjs/core";
import { Matrix, Vector3 } from "@babylonjs/core";
import { PUT_AWAY } from "../../../figures/bow/bowstring";
import { placeAnew } from "../placeAnew";

const SIDES = ["r", "l"] as const;

/** A hand, and the bone that things in it hang from. */
interface Hand {
  readonly hand: TransformNode;
  readonly holds: TransformNode;
  /** Where that bone is in an empty hand, seen from the hand. */
  readonly empty: Matrix;
}

/** Where a bone that things hang from is, seen from a hand. */
interface Held {
  readonly holds: TransformNode;
  readonly by: TransformNode;
  readonly place: Matrix;
}

/**
 * How a body holds things in one pose, for moves that say nothing of it, as those made for empty hands: what is in the other
 * hand than the one it hangs from, as a bow is, goes with that other one, and a hand whose thing is put away is empty.
 */
export class Grip {
  private readonly hands: readonly Hand[];
  private kept: readonly Held[] = [];

  /** Of a body as it is modelled, before any move. */
  constructor(skeleton: Skeleton) {
    const nodeOf = (name: string) => skeleton.bones.find((bone) => bone.name === name)?.getTransformNode() ?? null;
    this.hands = SIDES.flatMap((side) => {
      const [hand, holds] = [nodeOf(`hand_${side}`), nodeOf(`socket_hand_${side}`)];
      return hand && holds ? [{ hand, holds, empty: seenFrom(hand, holds) }] : [];
    });
  }

  /** Takes note of how the body holds things now. */
  note(): void {
    this.kept = this.hands.flatMap(({ hand, holds, empty }, index): Held[] => {
      const other = this.hands[1 - index]?.hand;
      const place = holds.getAbsolutePosition();
      if (place.y < PUT_AWAY) return [{ holds, by: hand, place: empty }];
      const isInOther = other && Vector3.Distance(place, other.getAbsolutePosition()) < Vector3.Distance(place, hand.getAbsolutePosition());
      return isInOther ? [{ holds, by: other, place: seenFrom(other, holds) }] : [];
    });
  }

  /** Has things held as they were then, however the hands are now, but for those that a move places itself. */
  keep(placed: ReadonlySet<TransformNode>): void {
    for (const { holds, by, place } of this.kept) {
      if (placed.has(holds)) continue;
      const above = holds.parent as TransformNode;
      place.multiply(by.getWorldMatrix()).multiply(Matrix.Invert(above.getWorldMatrix())).decompose(holds.scaling, holds.rotationQuaternion ?? undefined, holds.position);
      placeAnew([holds]);
    }
  }
}

const seenFrom = (hand: TransformNode, holds: TransformNode): Matrix => holds.getWorldMatrix().multiply(Matrix.Invert(hand.getWorldMatrix()));
