import { Matrix, PhysicsConstraintAxis, Quaternion, Vector3 } from "@babylonjs/core";
import type { Physics6DoFLimit, PhysicsConstraintParameters } from "@babylonjs/core";
import type { RagdollJoint } from "./ragdollProfile.ts";

/** Below this bend, in radians, a limb counts as straight and its bend can't show the hinge's axis. */
const STRAIGHT = 0.15;
const QUARTER_TURN = Math.PI / 2;

/** A joint between two parts, measured where the fighter was hit. Directions and the pivot are in world space. */
export interface JointPlacement {
  readonly joint: RagdollJoint;
  readonly parentFrame: Matrix;
  readonly childFrame: Matrix;
  /** Where the two parts meet: the child part's start. */
  readonly pivot: Vector3;
  /** Along the parent part, from its start to its end. */
  readonly parentAlong: Vector3;
  /** Along the child part. */
  readonly childAlong: Vector3;
}

/** A joint's frames in each part's own space and its limits, as the physics engine takes them. */
export interface JointSetup {
  readonly parameters: PhysicsConstraintParameters;
  readonly limits: Physics6DoFLimit[];
}

/**
 * Sets a joint up so the parts hold the pose they had when hit, with the limits counted from
 * that pose: a ball may swing and twist so far, a hinge may bend from straight to its maximum.
 */
export function jointSetup(placement: JointPlacement): JointSetup {
  const parentDir = placement.parentAlong.normalizeToNew();
  const childDir = placement.childAlong.normalizeToNew();
  const joint = placement.joint;
  if (joint.kind === "ball") {
    const twistAxis = childDir;
    return frames(placement, twistAxis, perpendicularTo(twistAxis), [
      { axis: PhysicsConstraintAxis.ANGULAR_X, minLimit: -joint.twist, maxLimit: joint.twist },
      { axis: PhysicsConstraintAxis.ANGULAR_Y, minLimit: -joint.swing, maxLimit: joint.swing },
      { axis: PhysicsConstraintAxis.ANGULAR_Z, minLimit: -joint.swing, maxLimit: joint.swing },
    ]);
  }
  const towards = Vector3.TransformNormal(Vector3.FromArray(joint.bend), placement.parentFrame).normalize();
  const axis = hingeAxis(parentDir, childDir, towards);
  const bent = signedAngle(parentDir, childDir, axis);
  return frames(placement, axis, parentDir, [
    { axis: PhysicsConstraintAxis.ANGULAR_X, minLimit: Math.min(0, -bent), maxLimit: Math.max(0, joint.max - bent) },
    { axis: PhysicsConstraintAxis.ANGULAR_Y, minLimit: 0, maxLimit: 0 },
    { axis: PhysicsConstraintAxis.ANGULAR_Z, minLimit: 0, maxLimit: 0 },
  ]);
}

/**
 * The axis a hinge turns about so that turning it the positive way bends the limb: taken from the
 * limb's own bend when it has one, else from the way the profile says it bends.
 */
export function hingeAxis(parentDir: Vector3, childDir: Vector3, towards: Vector3): Vector3 {
  const bentTo = rejection(childDir, parentDir);
  const way = bentTo.length() > Math.sin(STRAIGHT) && Vector3.Dot(bentTo, towards) > 0 ? bentTo : rejection(towards, parentDir);
  const axis = Vector3.Cross(parentDir, way).normalize();
  const turned = parentDir.applyRotationQuaternion(Quaternion.RotationAxis(axis, QUARTER_TURN));
  return Vector3.Dot(turned, way) >= 0 ? axis : axis.scale(-1);
}

/** The angle that turns `from` to `to` about `axis`, positive the way a positive turn about `axis` goes. */
export function signedAngle(from: Vector3, to: Vector3, axis: Vector3): number {
  const onPlane = rejection(from, axis).normalize();
  const ahead = onPlane.applyRotationQuaternion(Quaternion.RotationAxis(axis, QUARTER_TURN));
  const target = rejection(to, axis);
  return Math.atan2(Vector3.Dot(target, ahead), Vector3.Dot(target, onPlane));
}

/** Some direction at right angles to `dir`. */
export function perpendicularTo(dir: Vector3): Vector3 {
  const helper = Math.abs(dir.y) < 0.9 ? Vector3.Up() : Vector3.Right();
  return Vector3.Cross(dir, helper).normalize();
}

/** The part of `vector` at right angles to the unit vector `dir`. */
function rejection(vector: Vector3, dir: Vector3): Vector3 {
  return vector.subtract(dir.scale(Vector3.Dot(vector, dir)));
}

const LOCKED_LINEAR: Physics6DoFLimit[] = [
  { axis: PhysicsConstraintAxis.LINEAR_X, minLimit: 0, maxLimit: 0 },
  { axis: PhysicsConstraintAxis.LINEAR_Y, minLimit: 0, maxLimit: 0 },
  { axis: PhysicsConstraintAxis.LINEAR_Z, minLimit: 0, maxLimit: 0 },
];

function frames(placement: JointPlacement, axis: Vector3, perpendicular: Vector3, angular: Physics6DoFLimit[]): JointSetup {
  const intoParent = Matrix.Invert(placement.parentFrame);
  const intoChild = Matrix.Invert(placement.childFrame);
  const perp = rejection(perpendicular, axis).normalize();
  return {
    parameters: {
      pivotA: Vector3.TransformCoordinates(placement.pivot, intoParent),
      pivotB: Vector3.TransformCoordinates(placement.pivot, intoChild),
      axisA: Vector3.TransformNormal(axis, intoParent).normalize(),
      axisB: Vector3.TransformNormal(axis, intoChild).normalize(),
      perpAxisA: Vector3.TransformNormal(perp, intoParent).normalize(),
      perpAxisB: Vector3.TransformNormal(perp, intoChild).normalize(),
      collision: false,
    },
    limits: [...LOCKED_LINEAR, ...angular],
  };
}
