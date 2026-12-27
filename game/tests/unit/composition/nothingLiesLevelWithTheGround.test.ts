import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { SUNK } from "../../../src/presentation/camp/babylon/campModels";
import { BATTLEFIELD } from "../../../src/themes/lootingHell/battlefield";

const MODELS = join(import.meta.dirname, "../../../public/models");
/** How high up a model the ground comes, in metres, by the folder its file is in. */
const GROUND = { camp: SUNK, props: 0 } as const;
/** Two faces nearer to each other than this, in metres, flicker through one another as the viewer moves. */
const TOO_NEAR = 0.01;
/** How much of a model may do so, in square metres: a few cracks between its planks, too little to be seen. */
const SPECK = 0.1;
/** How straight up a face looks that lies flat, from 0 to 1. */
const FLAT = 0.98;
/** The ways to where a player may look from: from above, and slanting down from each side. */
const VIEWERS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => new Vector3(x, 1, z).normalize());
/** Spots spread over a triangle, by how much of each of its corners they are. */
const SPOTS = [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]].map((shares) => shares.map((share) => share / shares.reduce((sum, one) => sum + one)) as [number, number, number]);

interface Triangle {
  readonly corners: readonly [Vector3, Vector3, Vector3];
  /** Upright to it, as long as twice its area. */
  readonly out: Vector3;
}

let engine: NullEngine;
let scene: Scene;
let library: ModelLibrary;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  library = new ModelLibrary(scene, (file) => Promise.resolve(new Uint8Array(readFileSync(join(MODELS, file)))));
});

afterAll(() => {
  scene.dispose();
  engine.dispose();
});

async function trianglesOf(file: string): Promise<readonly Triangle[]> {
  const { meshes } = await library.get(file);
  return meshes.flatMap((mesh) => {
    const world = mesh.computeWorldMatrix(true);
    const positions = mesh.getVerticesData("position") ?? [];
    const points = Array.from({ length: positions.length / 3 }, (_, point) => Vector3.TransformCoordinates(Vector3.FromArray(positions, point * 3), world));
    const indices = mesh.getIndices() ?? [];
    return Array.from({ length: indices.length / 3 }, (_, triangle) => {
      const corners = [0, 1, 2].map((corner) => points[indices[triangle * 3 + corner]!]!) as [Vector3, Vector3, Vector3];
      // A model's root mirrors it, so its corners run the other way round.
      return { corners, out: corners[2].subtract(corners[0]).cross(corners[1].subtract(corners[0])) };
    });
  });
}

/** Whether a ray from here meets this triangle further on than right where it starts. */
function meets({ corners: [first, second, third], out }: Triangle, from: Vector3, way: Vector3): boolean {
  const slant = Vector3.Dot(out, way);
  if (Math.abs(slant) < 1e-9) return false;
  const far = Vector3.Dot(out, first.subtract(from)) / slant;
  if (far < TOO_NEAR / 2) return false;
  const at = from.add(way.scale(far));
  const sides = [[first, second], [second, third], [third, first]].map(([one, other]) => Vector3.Dot(out, other!.subtract(one!).cross(at.subtract(one!))));
  return sides.every((side) => side >= 0) || sides.every((side) => side <= 0);
}

/** How much of a model lies level with the ground, in square metres, where a player sees it. */
function flickering(triangles: readonly Triangle[], ground: number): number {
  const level = triangles.filter(({ corners, out }) => out.y > FLAT * out.length() && corners.every(({ y }) => Math.abs(y - ground) < TOO_NEAR));
  const seen = (from: Vector3) => VIEWERS.some((way) => !triangles.some((triangle) => meets(triangle, from, way)));
  return level.reduce((sum, { corners, out }) => {
    const spots = SPOTS.map((shares) => shares.reduce((at, share, corner) => at.add(corners[corner]!.scale(share)), Vector3.Zero()));
    return sum + out.length() / 2 * spots.filter(seen).length / spots.length;
  }, 0);
}

/** The storeys of houses under the ground: none of it is where their floors are. */
const CELLARS: ReadonlySet<string> = new Set(BATTLEFIELD.props.flatMap(({ house }) => house?.storeys?.filter(({ level }) => level < 0).map(({ prop }) => `${prop}.glb`) ?? []));

describe.each(Object.entries(GROUND))("no model for the %s", (folder, ground) => {
  const files = readdirSync(join(MODELS, folder), { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".glb") && !CELLARS.has(file));

  it.each(files)("lies level with the ground, where the two would flicker through each other: %s", async (file) => {
    expect(flickering(await trianglesOf(`${folder}/${file}`), ground)).toBeLessThan(SPECK);
  });
});
