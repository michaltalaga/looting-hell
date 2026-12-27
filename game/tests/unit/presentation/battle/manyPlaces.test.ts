import type { Mesh } from "@babylonjs/core";
import { AssetContainer, CreateBox, Matrix, NullEngine, Scene, TransformNode } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { heldModelOf } from "../../../../src/presentation/battle/babylon/heldModel";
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
    const [held] = heldModelOf(model, () => {}).meshes.map(({ mesh }) => mesh) as [Mesh];
    drawAtAll(held, [Matrix.Translation(1, 1, 1), Matrix.Translation(2, 1, 1)]);
    expect(lying.geometry).not.toBe(held.geometry);
    expect(placesOf(lying)).toEqual([[3, 0, 5]]);
    expect(placesOf(held)).toEqual([[1, 1, 1], [2, 1, 1]]);
  });
});
