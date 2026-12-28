import type { Mesh } from "@babylonjs/core";
import { AssetContainer, CreateBox, Matrix, NullEngine, Scene, TransformNode } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { heldModelOf } from "../../../../src/presentation/battle/babylon/heldMeshes";
import { InstanceBatch } from "../../../../src/presentation/battle/babylon/instanceBatch";
import { drawAtAll, modelAtAll } from "../../../../src/presentation/battle/babylon/manyPlaces";

describe("one model standing on the board and held by somebody", () => {
  let engine: NullEngine;
  let model: AssetContainer;

  beforeEach(() => {
    engine = new NullEngine();
    const scene = new Scene(engine);
    const root = new TransformNode("root", scene);
    CreateBox("box", {}, scene).parent = root;
    model = new AssetContainer(scene);
    model.rootNodes.push(root);
    model.moveAllFromScene();
  });

  afterEach(() => engine.dispose());

  const placesOf = (mesh: Mesh) => mesh.thinInstanceGetWorldMatrices().map((matrix) => matrix.getTranslation().asArray());

  it("is in each place of its own, however many there are of the other", () => {
    const [lying] = modelAtAll(model, "box", [Matrix.Translation(3, 0, 5)], () => {}).meshes as [Mesh];
    const [held] = heldModelOf(model, () => {}).pieces.map(({ mesh }) => mesh) as [Mesh];
    drawAtAll(held, [Matrix.Translation(1, 1, 1), Matrix.Translation(2, 1, 1)]);
    expect(lying.geometry).not.toBe(held.geometry);
    expect(placesOf(lying)).toEqual([[3, 0, 5]]);
    expect(placesOf(held)).toEqual([[1, 1, 1], [2, 1, 1]]);
  });

  /** Where the graphics card draws a mesh's copies, by the last it was given: Babylon's own list of them is right even where that isn't. */
  const drawnAt = (mesh: Mesh, many: number, given: ReadonlyMap<unknown, Float32Array>) => {
    const places = mesh.getVertexBuffer("world3")!;
    const [data, stride, offset] = [given.get(places.getBuffer())!, places.byteStride / 4, places.byteOffset / 4];
    return Array.from({ length: many }, (_, index) => [...data.slice(index * stride + offset, index * stride + offset + 3)]);
  };

  it.each(["held first", "laid down first"])("is drawn in every place by whoever draws it there, %s", (order) => {
    const given = new Map<unknown, Float32Array>();
    vi.spyOn(engine, "updateDynamicVertexBuffer").mockImplementation((buffer, data) => void given.set(buffer, Float32Array.from(data as Float32Array)));
    const batchOf = (at: readonly Matrix[]) => {
      const batch = new InstanceBatch(heldModelOf(model, () => {}).pieces[0]!.mesh, { colours: false, settings: false });
      return () => {
        batch.begin();
        for (const place of at) batch.add(place);
        batch.finish();
        return batch.mesh;
      };
    };
    const both = [batchOf([Matrix.Translation(1, 1, 1), Matrix.Translation(2, 1, 1)]), batchOf([Matrix.Translation(3, 0, 5)])];
    // Each is filled anew at every frame, in whichever order.
    const drawn = (order === "held first" ? both : both.toReversed()).map((fill) => fill());
    const [held, lying] = (order === "held first" ? drawn : drawn.toReversed()) as [Mesh, Mesh];
    expect(drawnAt(held, 2, given)).toEqual([[1, 1, 1], [2, 1, 1]]);
    expect(drawnAt(lying, 1, given)).toEqual([[3, 0, 5]]);
  });
});
