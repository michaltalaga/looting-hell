import { Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { spotOf } from "../../../../src/domain/battle/footprint";
import { pieceMatrix } from "../../../../src/presentation/battle/babylon/piecePlace";

describe("where a piece stands", () => {
  it.each([0, 60, 90, 180, 300])("is turned %i degrees just as the rules turn the ground it stands on", (turn) => {
    const at = { x: 3.4, z: 7.1 };
    const drawn = Vector3.TransformCoordinates(new Vector3(1.5, 0, 0.7), pieceMatrix({ propId: "cart", at, turn }));
    const ruled = spotOf({ at, turn }, 1.5, 0.7);
    expect(drawn.x).toBeCloseTo(ruled.x);
    expect(drawn.z).toBeCloseTo(ruled.z);
  });
});
