import { Matrix, PhysicsConstraintAxis, Quaternion, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { hingeAxis, jointSetup, perpendicularTo, signedAngle } from "../../../../../src/presentation/battle/babylon/physics/jointSetup.ts";
import type { JointPlacement } from "../../../../../src/presentation/battle/babylon/physics/jointSetup.ts";

const turn = (vector: Vector3, axis: Vector3, angle: number) => vector.applyRotationQuaternion(Quaternion.RotationAxis(axis, angle));
const limit = (setup: ReturnType<typeof jointSetup>, axis: number) => setup.limits.find((entry) => entry.axis === axis)!;
const DOWN = new Vector3(0, -1, 0);
const FORWARD = new Vector3(0, 0, 1);

/** An upper arm hanging from the origin, its forearm starting 0.3 m down, bent forward by `bent` radians. */
function elbow(bent: number, joint: JointPlacement["joint"] = { kind: "hinge", bend: [0, 0, 1], max: 2.5 }, parentFrame = Matrix.Identity()): JointPlacement {
  const pivot = new Vector3(0, -0.3, 0);
  const childAlong = turn(DOWN, Vector3.Right(), -bent);
  return { joint, parentFrame, childFrame: Matrix.RotationX(0.2).multiply(Matrix.Translation(pivot.x, pivot.y, pivot.z)), pivot, parentAlong: DOWN.scale(0.3), childAlong: childAlong.scale(0.25) };
}

describe("signedAngle", () => {
  it("measures a turn about an axis with its sign", () => {
    const axis = new Vector3(0.3, 1, -0.2).normalize();
    const from = perpendicularTo(axis);
    expect(signedAngle(from, turn(from, axis, 0.7), axis)).toBeCloseTo(0.7);
    expect(signedAngle(from, turn(from, axis, -1.2), axis)).toBeCloseTo(-1.2);
  });
});

describe("perpendicularTo", () => {
  it("gives a unit direction at right angles, whatever the direction", () => {
    for (const dir of [Vector3.Up(), new Vector3(1, 0.2, 0).normalize(), new Vector3(0, 0.95, 0.31).normalize()]) {
      const perpendicular = perpendicularTo(dir);
      expect(Vector3.Dot(perpendicular, dir)).toBeCloseTo(0);
      expect(perpendicular.length()).toBeCloseTo(1);
    }
  });
});

describe("hingeAxis", () => {
  it("turns a bent limb further the way it is bent", () => {
    const child = turn(DOWN, Vector3.Right(), -0.8);
    const axis = hingeAxis(DOWN, child, FORWARD);
    expect(signedAngle(DOWN, turn(child, axis, 0.1), axis)).toBeGreaterThan(signedAngle(DOWN, child, axis));
  });

  it("turns a straight limb the way the profile says it bends", () => {
    const axis = hingeAxis(DOWN, DOWN, FORWARD);
    expect(Vector3.Dot(turn(DOWN, axis, 0.3), FORWARD)).toBeGreaterThan(0);
  });

  it("follows the profile, not the limb, when the limb is bent the wrong way", () => {
    const axis = hingeAxis(DOWN, turn(DOWN, Vector3.Right(), 0.8), FORWARD);
    expect(Vector3.Dot(turn(DOWN, axis, 0.3), FORWARD)).toBeGreaterThan(0);
  });
});

describe("jointSetup", () => {
  it("pins both parts at the same point, in each part's own space", () => {
    const placement = elbow(0.6);
    const { parameters } = jointSetup(placement);
    expect(Vector3.TransformCoordinates(parameters.pivotA!, placement.parentFrame).subtract(placement.pivot).length()).toBeCloseTo(0);
    expect(Vector3.TransformCoordinates(parameters.pivotB!, placement.childFrame).subtract(placement.pivot).length()).toBeCloseTo(0);
    expect(parameters.collision).toBe(false);
  });

  it("locks the parts together and lets a ball joint swing and twist within the profile's limits", () => {
    const setup = jointSetup(elbow(0.3, { kind: "ball", swing: 1.1, twist: 0.4 }));
    for (const axis of [PhysicsConstraintAxis.LINEAR_X, PhysicsConstraintAxis.LINEAR_Y, PhysicsConstraintAxis.LINEAR_Z]) expect(limit(setup, axis)).toMatchObject({ minLimit: 0, maxLimit: 0 });
    expect(limit(setup, PhysicsConstraintAxis.ANGULAR_X)).toMatchObject({ minLimit: -0.4, maxLimit: 0.4 });
    expect(limit(setup, PhysicsConstraintAxis.ANGULAR_Y)).toMatchObject({ minLimit: -1.1, maxLimit: 1.1 });
    expect(limit(setup, PhysicsConstraintAxis.ANGULAR_Z)).toMatchObject({ minLimit: -1.1, maxLimit: 1.1 });
  });

  it("lets a hinge straighten from where it is bent, and bend on up to its maximum, and no other way", () => {
    const setup = jointSetup(elbow(0.6));
    const hinge = limit(setup, PhysicsConstraintAxis.ANGULAR_X);
    expect(hinge.minLimit).toBeCloseTo(-0.6);
    expect(hinge.maxLimit).toBeCloseTo(1.9);
    expect(limit(setup, PhysicsConstraintAxis.ANGULAR_Y)).toMatchObject({ minLimit: 0, maxLimit: 0 });
    expect(limit(setup, PhysicsConstraintAxis.ANGULAR_Z)).toMatchObject({ minLimit: 0, maxLimit: 0 });
  });

  it("reads the profile's bend direction in the parent part's frame, so a turned figure bends the same way", () => {
    const turned = Matrix.RotationY(Math.PI);
    const placement = elbow(0, undefined, turned);
    const { parameters } = jointSetup(placement);
    const axis = Vector3.TransformNormal(parameters.axisA!, turned);
    expect(Vector3.Dot(turn(DOWN, axis, 0.3), Vector3.TransformNormal(FORWARD, turned))).toBeGreaterThan(0);
  });
});
