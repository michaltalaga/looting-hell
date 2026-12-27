import { Vector3 } from "@babylonjs/core";
import type { TransformNode } from "@babylonjs/core";
import { BentBones, turnFrom } from "../bentBones";

/** How much of its length an arm may reach over: a straight one has no side to bend to. */
const STRAIGHTEST = 0.998;

/** Where an arm's elbow and wrist are. */
export interface Bend {
  readonly elbow: Vector3;
  readonly wrist: Vector3;
}

/** An arm of a body, from its shoulder's joint out. */
export class Arm {
  private readonly upper: TransformNode;
  private readonly lower: TransformNode;
  private readonly hand: TransformNode;
  private readonly bones: BentBones;

  constructor(upper: TransformNode, lower: TransformNode, hand: TransformNode) {
    this.upper = upper;
    this.lower = lower;
    this.hand = hand;
    this.bones = new BentBones(upper);
  }

  get shoulder(): Vector3 {
    return this.upper.getAbsolutePosition().clone();
  }

  get held(): Bend {
    return { elbow: this.lower.getAbsolutePosition().clone(), wrist: this.hand.getAbsolutePosition().clone() };
  }

  /** Takes back how it was bent last, for the bones that no move has turned since. */
  letBack(): void {
    this.bones.letBack();
  }

  /** The bend nearest to this one that its bones are long enough for, reaching over no more than this share of their length. */
  within({ elbow, wrist }: Bend, reach = 1): Bend {
    const [shoulder, now] = [this.shoulder, this.held];
    const [upper, lower] = [Vector3.Distance(shoulder, now.elbow), Vector3.Distance(now.elbow, now.wrist)];
    const way = wrist.subtract(shoulder);
    const far = Math.min((upper + lower) * Math.min(reach, STRAIGHTEST), Math.max(Math.abs(upper - lower) / STRAIGHTEST, way.length()));
    way.normalize();
    const along = (upper ** 2 - lower ** 2 + far ** 2) / (2 * far);
    const aside = elbow.subtract(shoulder);
    aside.subtractInPlace(way.scale(Vector3.Dot(aside, way))).normalize();
    return { wrist: shoulder.add(way.scale(far)), elbow: shoulder.add(way.scale(along)).addInPlace(aside.scaleInPlace(Math.sqrt(Math.max(0, upper ** 2 - along ** 2)))) };
  }

  /** Bends it so, its bones being long enough. The hand stays turned as it was, so what it holds goes on pointing where it did. */
  bendTo({ elbow, wrist }: Bend): void {
    const [shoulder, now] = [this.shoulder, this.held];
    const above = (this.upper.parent as TransformNode).getWorldMatrix();
    const upper = this.upper.getWorldMatrix().multiply(turnFrom(now.elbow.subtract(shoulder), elbow.subtract(shoulder)));
    const lower = this.lower.getWorldMatrix().multiply(turnFrom(now.wrist.subtract(now.elbow), wrist.subtract(elbow)));
    this.bones.turn(this.upper, upper, above);
    this.bones.turn(this.lower, lower, upper);
    this.bones.turn(this.hand, this.hand.getWorldMatrix(), lower);
    this.bones.place();
  }
}
