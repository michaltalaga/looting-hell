import { describe, expect, it } from "vitest";
import { Construction } from "../../../../../src/presentation/camp/raising/construction";
import { CampModels } from "../../../../../src/presentation/camp/stage/campModels";
import { MissionSheets } from "../../../../../src/presentation/camp/stage/missionSheets";
import type { ModelPart } from "../../../../../src/presentation/engine/thingEngine";
import { inThrees } from "../../../../../src/presentation/space/box";
import { Matrix } from "../../../../../src/presentation/space/matrix";
import { WrittenThings } from "../../../support/writtenThings";
import { PLANKS, settle } from "../campFixtures";

/** A triangle a metre high. */
const POST = [0, 0, 0, 1, 0, 0, 0, 1, 0];
/** Two posts that are put up one after another. */
const HUT: ModelPart = {
  local: Matrix.Identity(),
  corners: [...POST, 2, 0, 0, 3, 0, 0, 2, 1, 0],
  faces: [0, 1, 2, 3, 4, 5],
  notes: { raising: [["stand", 3, 0], ["stand", 3, 0.5]] },
};
const PLOT: ModelPart = { ...HUT, corners: POST, faces: [0, 1, 2], notes: { raising: [["set", 3, 0]] } };

describe("what stands in the camp, on an engine that isn't Babylon", () => {
  it("is put up piece by piece out of what stood there before", async () => {
    const engine = new WrittenThings({ "/plot.glb": [PLOT], "/hut.glb": [HUT] });
    const models = new CampModels(engine, () => undefined, () => 0);
    for (const name of ["plot", "hut"]) models.place(name, { model: `/${name}.glb`, x: 5, z: 7, turn: 180, height: 0 });
    await settle();
    expect(models.boundsOf("hut")!.max.x).toBeCloseTo(8);
    const [[plot], [hut]] = [models.partsOf("plot")!, models.partsOf("hut")!];
    const construction = new Construction(plot!, hut!, true, 0, () => undefined);
    construction.goal = 1;
    const [, goingUp] = engine.loose;
    const tops = () => {
      const corners = inThrees(goingUp!.numbers[0]!.now);
      return [corners[2]!.y, corners[5]!.y].map((top) => Math.round(top * 100) / 100);
    };
    construction.update(0);
    expect(tops()).toEqual([0, 0]);
    while (!construction.rests) construction.update(0.05);
    expect(tops()).toEqual([1, 1]);
  });

  it("has the missions' sheets nailed to its board, one for each, and taken down again", () => {
    const engine = new WrittenThings();
    const sheets = new MissionSheets(engine, { x: 10, z: 20, turn: 0, planks: PLANKS }, 1, () => undefined);
    const hang = { tilt: 0, drop: 0 };
    sheets.nail({ picture: {} as HTMLCanvasElement, hangs: [hang, hang] });
    const [hung] = [...engine.hanging.values()];
    expect(sheets.corners).toHaveLength(2);
    for (const { x, y, z } of inThrees(hung!.corners)) expect(Math.hypot(x - 10, y - 2.7, z - 20)).toBeLessThan(2.5);
    sheets.nail(null);
    expect([engine.hanging.size, sheets.corners.length]).toEqual([0, 0]);
  });
});
