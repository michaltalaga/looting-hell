import { Mesh, NullEngine, Scene, VertexBuffer } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WAYS } from "../../../../../src/presentation/camp/campMoments";
import { piecesOf } from "../../../../../src/presentation/camp/babylon/raising/pieces";
import { poseOf, secondsOf, strikesAt } from "../../../../../src/presentation/camp/babylon/raising/ways";
import type { PieceRoom } from "../../../../../src/presentation/camp/babylon/raising/ways";

const ROOM: PieceRoom = { low: [1, 0.5, 1], high: [2, 3, 1.2], out: [1, 0] };

describe("the pieces a building's model is put up from", () => {
  let engine: NullEngine;
  let scene: Scene;
  beforeEach(() => {
    engine = new NullEngine();
    scene = new Scene(engine);
  });
  afterEach(() => {
    scene.dispose();
    engine.dispose();
  });

  const noted = (raising: unknown) => {
    const mesh = new Mesh("building", scene);
    mesh.setVerticesData(VertexBuffer.PositionKind, new Float32Array(6 * 3));
    mesh.metadata = { gltf: { extras: { raising } } };
    return piecesOf(mesh);
  };

  it("are those its model notes, one after another", () => {
    expect(noted([["stand", 2, 0.5], ["knock", 4, 0, [7, 1, 2, 3, 0.8]]])).toEqual([
      { way: "stand", first: 0, corners: 2, turn: 0.5, stood: null },
      { way: "knock", first: 2, corners: 4, turn: 0, stood: { piece: 7, by: [1, 2, 3], size: 0.8 } },
    ]);
  });

  it("are the whole building at once where the model notes none, or notes what doesn't fit it", () => {
    for (const note of [undefined, [["stand", 2, 0]], [["fly", 6, 0]]]) expect(noted(note)).toEqual([{ way: "rise", first: 0, corners: 6, turn: 0, stood: null }]);
  });
});

describe.each(WAYS)('a piece that goes up by the way "%s"', (way) => {
  it.each(["up", "down"] as const)("ends in its place, or out of sight, and strikes once on its way %s", (direction) => {
    const home = poseOf(way, direction, 1, ROOM);
    expect(home.size.map((size) => Math.round(size * 1000) / 1000)).toEqual([1, 1, 1]);
    expect(home.tip).toBeCloseTo(0);
    for (const far of home.by) expect(far).toBeCloseTo(0);
    const gone = poseOf(way, direction, 0, ROOM);
    // Nothing of it, or all of it under the ground.
    expect(gone.size.some((size) => size < 0.05) || ROOM.high[1] + gone.by[1] <= 0).toBe(true);
    expect(secondsOf(way, direction)).toBeGreaterThan(0);
    expect(strikesAt(way, direction)).toBeGreaterThanOrEqual(0);
    expect(strikesAt(way, direction)).toBeLessThanOrEqual(1);
  });
});
