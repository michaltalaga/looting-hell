import { Matrix, Quaternion, TransformNode, Vector3 } from "@babylonjs/core";
import { placeAnew } from "../placeAnew";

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
  /** Its bones and all that hangs from them, each after what it hangs from. */
  private readonly hanging: readonly TransformNode[];
  /** How its bones were turned before it was bent, and how that left them. */
  private readonly turned = new Map<TransformNode, { readonly before: Quaternion; readonly after: Quaternion }>();

  constructor(upper: TransformNode, lower: TransformNode, hand: TransformNode) {
    this.upper = upper;
    this.lower = lower;
    this.hand = hand;
    this.hanging = [upper, ...upper.getDescendants(false).filter((node) => node instanceof TransformNode)];
  }

  get shoulder(): Vector3 {
    return this.upper.getAbsolutePosition().clone();
  }

  get held(): Bend {
    return { elbow: this.lower.getAbsolutePosition().clone(), wrist: this.hand.getAbsolutePosition().clone() };
  }

  /** Takes back how it was bent last, for the bones that no move has turned since. */
  letBack(): void {
    const left = [...this.turned].filter(([bone, { after }]) => bone.rotationQuaternion?.equals(after));
    for (const [bone, { before }] of left) bone.rotationQuaternion = before;
    this.turned.clear();
    if (left.length > 0) this.placeBones();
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
    this.turn(this.upper, upper, above);
    this.turn(this.lower, lower, upper);
    this.turn(this.hand, this.hand.getWorldMatrix(), lower);
    this.placeBones();
  }

  /** Turns a bone so that it is turned as `world` says while what it hangs from is turned as `above` says. */
  private turn(bone: TransformNode, world: Matrix, above: Matrix): void {
    const before = bone.rotationQuaternion?.clone() ?? Quaternion.Identity();
    const after = new Quaternion();
    world.multiply(Matrix.Invert(above)).decompose(undefined, after);
    this.turned.set(bone, { before, after });
    bone.rotationQuaternion = after.clone();
  }

  private placeBones(): void {
    placeAnew(this.hanging);
  }
}

/** The shortest turn from one way to another. */
function turnFrom(one: Vector3, other: Vector3): Matrix {
  return Quaternion.FromUnitVectorsToRef(one.normalize(), other.normalize(), new Quaternion()).toRotationMatrix(new Matrix());
}
