import { MeshBuilder, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { furthestOut, outlineOf } from "../../../../src/presentation/camp/babylon/outline";

describe("the points of a thing furthest out", () => {
  let engine: NullEngine;
  let scene: Scene;

  beforeEach(() => {
    engine = new NullEngine();
    scene = new Scene(engine);
  });
  afterEach(() => engine.dispose());

  it("are a box's corners where it stands in the world, and nothing inside it", () => {
    const box = MeshBuilder.CreateBox("box", { width: 2, height: 4, depth: 6 }, scene);
    box.position.set(10, 2, 0);
    const inside = MeshBuilder.CreateSphere("ball", { diameter: 1 }, scene);
    inside.position.copyFrom(box.position);
    const points = furthestOut([box, inside]);
    expect(points).toHaveLength(8);
    for (const x of [9, 11]) for (const y of [0, 4]) for (const z of [-3, 3]) expect(points.some((point) => point.equalsWithEpsilon(new Vector3(x, y, z)))).toBe(true);
  });

  it("are none where there is nothing", () => {
    expect(furthestOut([])).toEqual([]);
  });
});

describe("an outline round spots", () => {
  it("goes from one outer spot to the next, and leaves out those within and those on its sides", () => {
    const outline = outlineOf([{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 2, y: 0 }, { x: 0, y: 4 }, { x: 1, y: 3 }]);
    expect(outline).toEqual([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }]);
  });

  it("has no inside for spots on one line", () => {
    expect(outlineOf([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]).length).toBeLessThan(3);
  });
});
