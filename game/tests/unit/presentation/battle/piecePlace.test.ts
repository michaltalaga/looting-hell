import { describe, expect, it } from "vitest";
import { spotOf } from "../../../../src/domain/battle/footprint";
import { pieceMatrix } from "../../../../src/presentation/battle/stage/scenery/piecePlace";
import { spotIn } from "../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../src/presentation/space/vector3";

describe("where a piece stands", () => {
  it.each([0, 60, 90, 180, 300])("is turned %i degrees just as the rules turn the ground it stands on", (turn) => {
    const at = { x: 3.4, z: 7.1 };
    const drawn = spotIn(new Vector3(1.5, 0, 0.7), pieceMatrix({ at, turn }));
    const ruled = spotOf({ at, turn }, 1.5, 0.7);
    expect(drawn.x).toBeCloseTo(ruled.x);
    expect(drawn.z).toBeCloseTo(ruled.z);
  });
});
