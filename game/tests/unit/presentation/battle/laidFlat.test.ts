import { describe, expect, it } from "vitest";
import { engineMatrix } from "../../../../src/presentation/battle/babylon/engineSpace";
import { laidFlat } from "../../../../src/presentation/battle/babylon/laidFlat";
import { Matrix, spotIn, wayIn } from "../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../src/presentation/space/vector3";

const NEAR = 3;

/** The corners of a box from one corner to the opposite one. */
const box = (from: readonly [number, number, number], to: readonly [number, number, number]): readonly Vector3[] => [from[0], to[0]].flatMap((x) => [from[1], to[1]].flatMap((y) => [from[2], to[2]].map((z) => new Vector3(x, y, z))));
/** Made upright, as all that is held: a sword with its guard, and a crossbow, whose bow could carry it standing on its end. */
const SWORD = [...box([-0.03, -0.1, -0.01], [0.03, 0.9, 0.01]), ...box([-0.12, 0, -0.02], [0.12, 0.04, 0.02])];
const CROSSBOW = [...box([-0.03, 0, -0.03], [0.03, 0.7, 0.03]), ...box([-0.35, 0.65, -0.02], [0.35, 0.7, 0.02])];

function laid(corners: readonly Vector3[], inHand: Matrix, hand: Vector3) {
  const lies = laidFlat(corners, inHand, hand);
  const heights = corners.map((corner) => spotIn(corner, lies).y);
  return { lies, low: Math.min(...heights), high: Math.max(...heights) };
}

describe("a thing let go of", () => {
  it.each([
    ["a sword held up", SWORD, Matrix.Translation(0.2, 1, 0.3)],
    ["a sword pointing down, half in the ground", SWORD, Matrix.RotationAxis(Vector3.Right(), 3).multiply(Matrix.Translation(0.2, 0.4, 0.3))],
    ["a sword held aslant", SWORD, Matrix.RotationAxis(Vector3.Forward(), 1.1).multiply(Matrix.RotationY(0.7)).multiply(Matrix.Translation(0.2, 1, 0.3))],
    ["a crossbow held upright", CROSSBOW, Matrix.Translation(0.2, 1, 0.3)],
    ["a crossbow on its bow", CROSSBOW, Matrix.RotationAxis(Vector3.Right(), Math.PI).multiply(Matrix.Translation(0.2, 0.7, 0.3))],
  ])("lies flat on the ground: %s", (_, corners, inHand) => {
    const { low, high } = laid(corners, inHand, new Vector3(0.2, 1, 0.3));
    expect(low).toBeCloseTo(0, NEAR);
    expect(high).toBeLessThan(0.09);
  });

  it("lies where the hand was, and as it was turned there", () => {
    const hand = new Vector3(0.2, 1, 0.3);
    const held = Matrix.RotationAxis(Vector3.Forward(), -1.4).multiply(Matrix.RotationY(0.7)).multiply(Matrix.Translation(hand.x, hand.y, hand.z));
    const { lies } = laid(SWORD, held, hand);
    const { x, z } = spotIn(Vector3.Zero(), lies);
    expect(x).toBeCloseTo(hand.x, 1);
    expect(z).toBeCloseTo(hand.z, 1);
    const [pointed, points] = [held, lies].map((place) => wayIn(Vector3.Up(), place)) as [Vector3, Vector3];
    expect(Vector3.Dot(points, new Vector3(pointed.x, 0, pointed.z).normalize())).toBeGreaterThan(0.95);
  });

  it("isn't turned into its mirror image", () => {
    const mirrored = Matrix.Scaling(1, 1, -1).multiply(Matrix.Translation(0, 1, 0));
    expect(engineMatrix(laidFlat(SWORD, mirrored, new Vector3(0, 1, 0))).determinant()).toBeLessThan(0);
  });
});
