import type { NullEngine } from "@babylonjs/core";
import { describe, expect, it, onTestFinished } from "vitest";
import type { BodyAsked } from "../../../../../src/presentation/engine/figureEngine";
import type { BakedPart } from "../../../../../src/presentation/battle/babylon/bakedPart";
import { BabylonFigures } from "../../../../../src/presentation/battle/babylon/babylonFigures";
import { RecordingDesk } from "../../../../../src/presentation/battle/babylon/moves/recordingDesk";
import type { MoveSource } from "../../../../../src/presentation/figures/moves/recordedMove";
import { atOnce } from "../../../support/atOnce";
import { readModel } from "../../../support/publicFiles";
import { sceneOfModels } from "../../../support/sceneOfModels";
import { asked } from "../../../support/someMoves";

const HAG = "/models/trial/dressed/sculpted/hag.glb";
const hag = (clips: readonly string[]): BodyAsked => ({ ...asked(HAG, clips), spare: 1 });

function figuresMovedBy(moves: MoveSource | null) {
  const { scene, library } = sceneOfModels(onTestFinished);
  const figures = new BabylonFigures(scene, library, { moves });
  return { scene, engine: scene.getEngine() as NullEngine, bodyOf: async (body: BodyAsked) => atOnce(await figures.bodyOf(body)) };
}

/** Has moves recorded as the game's threads do. */
function elsewhere(): MoveSource {
  const desk = new RecordingDesk(readModel);
  onTestFinished(() => desk.dispose());
  return { recorded: (each) => desk.record(each), ahead: () => {} };
}

describe("figures whose moves are recorded elsewhere", () => {
  it("move just as those whose moves are recorded beside the picture", async () => {
    const [here, there] = await Promise.all([figuresMovedBy(null), figuresMovedBy(elsewhere())].map(({ bodyOf }) => bodyOf(hag(["idle", "walk"]))));
    expect([...there!.clips]).toEqual([...here!.clips]);
    expect(there!.height).toBe(here!.height);
    expect([...there!.sockets.keys()]).toEqual([...here!.sockets.keys()]);
    expect(there!.joints).toEqual(here!.joints);
    for (const { start, end } of here!.clips.values()) for (const row of [start, end]) expect(there!.rows.read(row)).toEqual(here!.rows.read(row));
  });

  it("are recorded beside the picture where that fails", async () => {
    const { bodyOf } = figuresMovedBy({ recorded: () => Promise.reject(new Error("no threads")), ahead: () => {} });
    expect((await bodyOf(hag(["walk"]))).clips.has("walk")).toBe(true);
  });

  it("share a model's shape and paint, however many moves it is shown in, and each shows its own", async () => {
    const { bodyOf } = figuresMovedBy(elsewhere());
    const [walking, dying] = [await bodyOf(hag(["walk"])), await bodyOf(hag(["death"]))].map(({ parts }) => parts as readonly BakedPart[]);
    expect(walking!.length).toBeGreaterThan(0);
    for (const [index, { mesh }] of walking!.entries()) {
      const other = dying![index]!.mesh;
      expect(other.name).toBe(mesh.name);
      expect(other).not.toBe(mesh);
      expect(other.material).toBe(mesh.material);
      expect(other.getTotalIndices()).toBe(mesh.getTotalIndices());
      expect(other.bakedVertexAnimationManager).not.toBe(mesh.bakedVertexAnimationManager);
    }
  });
});
