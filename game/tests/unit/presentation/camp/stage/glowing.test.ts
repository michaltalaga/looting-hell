import { describe, expect, it, onTestFinished } from "vitest";
import type { PropLook } from "../../../../../src/domain/model/scenery";
import type { GlowingPiece } from "../../../../../src/presentation/battle/stage/scenery/glowingPieces";
import { glowingAlongTheRoad } from "../../../../../src/presentation/camp/stage/glowing";
import { campStageOf } from "../../../support/campStages";
import { sceneOfModels } from "../../../support/sceneOfModels";
import { PLAYED_WARBANDS } from "../../../support/warbands";
import { quietCamp } from "../campFixtures";

const LAMP: PropLook = { id: "lamp", kind: "light", size: { width: 1, depth: 1, height: 3 }, glow: "#8ff0d0", fires: [{ right: 0.2, front: 0.5, height: 2, width: 0.5 }], shape: "lamp" };
const ROCK: PropLook = { ...LAMP, id: "rock", glow: null, fires: [] };
const propLook = (model: string) => [LAMP, ROCK].find(({ id }) => `props/${id}` === model) ?? null;
/** How far off a fire may be from where it is to burn, in metres: a thing sinks a little into the ground. */
const NEARLY = 1;

describe("what shines along the camp's road", () => {
  it("does so where its fire burns, turned and as large as it stands there, and nothing else does", () => {
    const roadside = [{ model: "props/lamp", x: 4, z: 60, turn: 0, scale: 2 }, { model: "props/rock", x: 0, z: 50, turn: 0 }, { model: "camp/desk", x: 0, z: 40, turn: 0 }];
    const [lamp, ...others] = glowingAlongTheRoad({ roadside, propLook }, [], () => 10);
    expect(others).toEqual([]);
    const { light, fires, colour } = lamp!;
    expect(colour).toBe(LAMP.glow);
    expect(fires).toHaveLength(1);
    // Its front is to the viewer, whose right is its own left.
    expect(light.x).toBeCloseTo(4.4, NEARLY);
    expect(light.y).toBeCloseTo(14, NEARLY);
    expect(light.z).toBeCloseTo(59, NEARLY);
  });

  it("does so only while it stands there", () => {
    const roadside = [{ model: "props/lamp", x: 4, z: 60, turn: 0, during: "fair" }, { model: "props/lamp", x: -4, z: 60, turn: 0, unless: "fair" }];
    const lit = (drolleries: readonly string[]) => glowingAlongTheRoad({ roadside, propLook }, drolleries, () => 0).map(({ light }) => Math.sign(light.x));
    expect([lit([]), lit(["fair"])]).toEqual([[-1], [1]]);
  });

  it("is a lamp on either side of the way into Hell in the game's own camps", () => {
    for (const { id } of PLAYED_WARBANDS) {
      let lit: readonly GlowingPiece[] = [];
      const { stage } = campStageOf(id, sceneOfModels(onTestFinished), { shine: (glowing) => (lit = glowing) });
      stage.settle(quietCamp({ buildings: [], band: [] }), true);
      expect(lit.map(({ light }) => Math.sign(light.x)).toSorted((one, other) => one - other)).toEqual([-1, 1]);
    }
  });
});
