import type { Mesh } from "@babylonjs/core";
import { MeshBuilder, NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { furthestOut } from "../../../../src/presentation/camp/stage/outline";
import { Matrix } from "../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../src/presentation/space/vector3";
import { isThere } from "../../support/alike";

/** What stands where this mesh does. */
const standing = (mesh: Mesh) => ({ corners: mesh.getVerticesData("position")!, at: Matrix.of(mesh.computeWorldMatrix(true)) });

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
    const points = furthestOut([box, inside].map(standing));
    expect(points).toHaveLength(8);
    for (const x of [9, 11]) for (const y of [0, 4]) for (const z of [-3, 3]) expect(points.some((point) => isThere(point, new Vector3(x, y, z)))).toBe(true);
  });

  it("are none where there is nothing", () => {
    expect(furthestOut([])).toEqual([]);
  });
});
