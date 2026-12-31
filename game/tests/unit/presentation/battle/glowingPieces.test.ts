import { describe, expect, it } from "vitest";
import { glowingPieces, isAblaze } from "../../../../src/presentation/battle/stage/scenery/glowingPieces";
import { propOf } from "../../support/battleFixtures";
import { shownBoard } from "../../support/battleShown";

const TOMB = propOf("tomb", { width: 2, depth: 1, height: 1 }, { glow: "#ff8a24", fires: [{ right: 0.5, front: 0.2, height: 0.7, width: 0.6 }, { right: -0.5, front: 0.2, height: 0.7, width: 0.4 }] });
const POOL = propOf("pool", { width: 2, depth: 2, height: 0.5 }, { glow: "#ff7a20" });
const CRATE = propOf("crate");
const at = { x: 10, z: 8 };

describe("the glowing pieces of a board", () => {
  it("are those whose prop glows, in its colour, and burn only where it says", () => {
    const pieces = glowingPieces(shownBoard({ pieces: [{ propId: "tomb", at, turn: 0 }, { propId: "pool", at: { x: 3, z: 3 }, turn: 0 }, { propId: "crate", at: { x: 5, z: 5 }, turn: 0 }] }), [TOMB, POOL, CRATE]);
    expect(pieces.map(({ prop, colour, fires }) => [prop.id, colour, fires.length])).toEqual([["tomb", "#ff8a24", 2], ["pool", "#ff7a20", 0]]);
    expect(pieces[1]?.light).toMatchObject({ x: 3, z: 3 });
  });

  it("light the ground some way round them, and burn where a flame is as large as a fire's, not a candle's", () => {
    const [tomb] = glowingPieces(shownBoard({ pieces: [{ propId: "tomb", at, turn: 0 }] }), [TOMB]);
    expect(tomb!.reach).toBeGreaterThan(tomb!.halo);
    expect(tomb!.halo).toBeGreaterThan(0);
    expect(tomb!.fires.map((fire) => isAblaze(fire))).toEqual([true, true]);
    expect(isAblaze({ ...tomb!.fires[0]!, width: 0.15 })).toBe(false);
  });

  it("carry their fires round with them as they are turned, the light in the middle of them", () => {
    const fireOf = (turn: number) => glowingPieces(shownBoard({ pieces: [{ propId: "tomb", at, turn }] }), [TOMB])[0]!;
    // Its front toward +z, its right is toward -x.
    expect(fireOf(0).fires[0]?.at.x).toBeCloseTo(at.x - 0.5);
    expect(fireOf(0).fires[0]?.at.z).toBeCloseTo(at.z + 0.2);
    expect(fireOf(180).fires[0]?.at.x).toBeCloseTo(at.x + 0.5);
    expect(fireOf(180).fires[0]?.at.z).toBeCloseTo(at.z - 0.2);
    expect(fireOf(90).light.x).toBeCloseTo(at.x + 0.2);
    expect(fireOf(90).light.y).toBeCloseTo(0.7);
  });
});
