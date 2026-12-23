import { Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { pieceMatrix } from "../../../../src/presentation/battle/babylon/piecePlace";
import { propOf } from "../../support/battleFixtures";

/** Which way a piece's front, its model's +Z, looks once it stands on the board. */
function lookOf(prop: ReturnType<typeof propOf>): Vector3 {
  return Vector3.TransformNormal(Vector3.Forward(), pieceMatrix({ propId: prop.id, at: { x: 3.4, z: 7.1 }, turn: 2 }, prop));
}

describe("where a piece stands", () => {
  it("spins a tree its own way, but not one with a front, which looks where it is turned", () => {
    expect(lookOf(propOf("face-tree", {}, { kind: "tree", hasFront: true })).z).toBeCloseTo(-1);
    expect(lookOf(propOf("tree", {}, { kind: "tree" })).z).not.toBeCloseTo(-1);
  });
});
