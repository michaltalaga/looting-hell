import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Matrix, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { gateGround } from "../../../src/presentation/afterBattle/gateGround";
import { turnOf } from "../../../src/presentation/camp/babylon/campModels";
import { layRoad } from "../../../src/presentation/camp/road/roadPlan";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** How near its end the hill's end is, in metres. */
const END = 1;
/** The room somebody needs who walks in: to each side, and from over the threshold to over their head, in metres. */
const WALKER = { beside: 1.2, from: 0.4, to: 2.4 } as const;

let engine: NullEngine;
let scene: Scene;
/** The gate's points as it stands, turned to the viewer, off its place on the ground, in metres. */
let points: readonly Vector3[];

beforeAll(async () => {
  engine = new NullEngine();
  scene = new Scene(engine);
  const library = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
  const { meshes } = await library.get(campLooks().lookFor("mad-megs-mob").models.gate);
  points = meshes.flatMap((mesh) => {
    const corners = mesh.getVerticesData("position") ?? [];
    const world = mesh.computeWorldMatrix(true).multiply(Matrix.RotationY(turnOf(0)));
    return Array.from({ length: corners.length / 3 }, (_, corner) => Vector3.TransformCoordinates(Vector3.FromArray(corners, corner * 3), world));
  });
});

afterAll(() => {
  scene.dispose();
  engine.dispose();
});

describe.each([["in camp", layRoad([])], ["after a battle", gateGround()]])("the gate of Hell %s", (_where, plan) => {
  const { gate, throat } = plan;
  const foot = plan.heightAt(gate);

  it("shuts the valley from side to side: both its ends lie under the slopes", () => {
    for (const side of [-1, 1]) {
      const furthest = Math.max(...points.map(({ x }) => x * side));
      const end = points.filter(({ x }) => x * side > furthest - END);
      for (const { x, y, z } of end) expect(y + foot).toBeLessThan(plan.heightAt({ x: gate.x + x, z: gate.z + z }));
    }
  });

  it("leaves the way in open as far as the glow at its end", () => {
    const inTheWay = points.filter(({ x, y, z }) => Math.abs(x) < WALKER.beside && y > WALKER.from && y < WALKER.to && gate.z + z < throat.z - END);
    expect(inTheWay).toHaveLength(0);
  });
});
