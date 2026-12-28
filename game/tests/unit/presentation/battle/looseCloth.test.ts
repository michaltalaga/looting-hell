import type { AbstractMesh, Mesh } from "@babylonjs/core";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loosened, partOf } from "../../../../src/presentation/battle/babylon/babylonThings";
import { openModel } from "../../../../src/presentation/battle/babylon/modelFile";
import { WIND, WIND_WIDE } from "../../../../src/presentation/battle/babylon/wind/looseCloth";
import { PiecedPart } from "../../../../src/presentation/camp/raising/piecedPart";
import type { Pose } from "../../../../src/presentation/camp/raising/ways";
import { Matrix } from "../../../../src/presentation/space/matrix";
import { tinyBuilding, tinyFlagged } from "../../admin/stage/tinyModels";

/** Three triangles: a post, a flag that streams along x, and a rag that swings along z. */
const FLAGGED = tinyFlagged(3, [[3, 1, 0, 1, [0, 50, 100]], [6, 0, -1, 0, [0, 0, 30]]]);
const CORNERS = 9;
const FAR = 2;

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

const open = async (bytes: Uint8Array): Promise<Mesh> => (await openModel(bytes, scene)).meshes.find((mesh) => mesh.getTotalVertices() > 0) as Mesh;
/** What each corner carries for the wind. */
const windOf = (mesh: AbstractMesh): readonly number[][] => {
  const all = [...(mesh.getVerticesData(WIND) ?? [])];
  return Array.from({ length: all.length / WIND_WIDE }, (_, corner) => all.slice(corner * WIND_WIDE, (corner + 1) * WIND_WIDE));
};
const reaches = (mesh: AbstractMesh): readonly number[] => windOf(mesh).map((corner) => Math.round(corner[FAR]! * 1000) / 1000 + 0);

describe("the loose cloth of a model", () => {
  it("is what the model says: each corner by how far it is from where the cloth is held, below 0 where it hangs", async () => {
    const mesh = await open(FLAGGED);
    expect(windOf(mesh)).toHaveLength(CORNERS);
    expect(reaches(mesh)).toEqual([0, 0, 0, 0, 0.5, 1, 0, 0, -0.3]);
    expect(windOf(mesh)[4]!.slice(0, 2)).toEqual([1, 0]);
    expect(windOf(mesh)[8]!.slice(0, 2)).toEqual([0, -1]);
  });

  it("waves each in a time of its own", async () => {
    const wind = windOf(await open(FLAGGED));
    expect(wind[3]![3]).toBe(wind[5]![3]);
    expect(wind[8]![3]).not.toBe(wind[5]![3]);
  });

  it("costs a model that has none nothing", async () => {
    const mesh = await open(tinyBuilding([{ way: "stand", turn: 0 }]));
    expect(mesh.isVerticesDataPresent(WIND)).toBe(false);
    expect(mesh.material?.pluginManager?.getPlugin("Wind") ?? null).toBeNull();
  });
});

describe("the flags of a building going up", () => {
  const AS_MADE: Pose = { about: [0, 0, 0], by: [0, 0, 0], size: [1, 1, 1], tip: 0 };

  it("wave only once they are there, no further than they are unrolled, and as made in the end", async () => {
    const mesh = await open(FLAGGED);
    const made = reaches(mesh);
    const pieces = new PiecedPart({ ...partOf(mesh), at: Matrix.of(mesh.computeWorldMatrix(true)), loosen: () => loosened(mesh) });
    pieces.hide(1);
    pieces.show();
    expect(reaches(mesh)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, -0.3]);
    pieces.pose(1, { ...AS_MADE, size: [1, 0.5, 1] });
    pieces.show();
    expect(reaches(mesh)).toEqual([0, 0, 0, 0, 0.25, 0.5, 0, 0, -0.3]);
    pieces.release();
    expect(reaches(mesh)).toEqual(made);
  });
});
