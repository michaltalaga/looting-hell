import { Mesh, NullEngine, Scene, VertexBuffer } from "@babylonjs/core";
import { expect, it } from "vitest";
import { LIE } from "../../../../src/presentation/battle/babylon/liquid/liquidSheet";
import { campStream } from "../../../../src/presentation/camp/babylon/campStream";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";

/** Its shore lies within the water by at most this much, in metres. */
const SLACK = 0.3;

it("the camp's stream is no river of blood", () => {
  const kinds = [...campStream().keys()];
  expect(kinds).toHaveLength(1);
  expect(kinds).not.toContain("blood");
});

it("the camp's stream fills its bed: under water exactly where its shores say, and out of sight under its banks past them", () => {
  const engine = new NullEngine();
  const mesh = new Mesh("stream", new Scene(engine));
  for (const sheet of campStream().values()) sheet.applyTo(mesh);
  const plan = layRoad([]);
  const places = [...mesh.getVerticesData(VertexBuffer.PositionKind)!];
  const lies = [...mesh.getVerticesData(LIE)!];
  // In the valley's middle, where no hillside comes down to the water.
  const corners = Array.from({ length: places.length / 3 }, (_, corner) => ({ x: places[corner * 3]!, y: places[corner * 3 + 1]!, z: places[corner * 3 + 2]!, shore: lies[corner * 4]! })).filter(({ x }) => Math.abs(x) < 19);
  expect(corners.length).toBeGreaterThan(100);
  for (const { x, y, z, shore } of corners.filter((corner) => corner.shore > 0 || corner.shore < -SLACK)) expect(y > plan.heightAt({ x, z })).toBe(shore > 0);
  expect(corners.some(({ shore }) => shore > 0) && corners.some(({ shore }) => shore < 0)).toBe(true);
  engine.dispose();
});
