import { NullEngine, Scene, VertexData } from "@babylonjs/core";
import { afterAll, describe, expect, it } from "vitest";
import { cutOut } from "../../../../src/presentation/camp/babylon/groundOpenings";
import type { Opening } from "../../../../src/presentation/camp/babylon/groundOpenings";
import type { GroundPoint } from "../../../../src/presentation/camp/road/ground";

const engine = new NullEngine();
const scene = new Scene(engine);
afterAll(() => {
  scene.dispose();
  engine.dispose();
});

/** Sloping ground from 0 to 4 on either way, a metre a square, whose picture and colour say where each corner is. */
const SIZE = 4;
const heightAt = ({ x, z }: GroundPoint) => 0.1 * x + 0.05 * z;
function sheet(): VertexData {
  const corners = Array.from({ length: (SIZE + 1) ** 2 }, (_, index) => ({ x: index % (SIZE + 1), z: Math.floor(index / (SIZE + 1)) }));
  const data = new VertexData();
  data.positions = corners.flatMap((at) => [at.x, heightAt(at), at.z]);
  data.normals = corners.flatMap(() => [0, 1, 0]);
  data.uvs = corners.flatMap(({ x, z }) => [x / SIZE, z / SIZE]);
  data.colors = corners.flatMap(({ x }) => [x / SIZE, 0, 0, 1]);
  data.indices = corners.flatMap(({ x, z }, index) => (x < SIZE && z < SIZE ? [index, index + 1, index + SIZE + 2, index, index + SIZE + 2, index + SIZE + 1] : []));
  return data;
}
const OPENING: Opening = [{ x: 1.3, z: 0.6 }, { x: 2.2, z: 0.7 }, { x: 2.1, z: 3.1 }, { x: 1.2, z: 3 }];
const crossOf = (a: GroundPoint, b: GroundPoint, c: GroundPoint) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
function trianglesOf({ positions, indices }: VertexData): readonly (readonly [GroundPoint, GroundPoint, GroundPoint])[] {
  const at = (corner: number) => ({ x: positions![corner * 3]!, z: positions![corner * 3 + 2]! });
  return Array.from({ length: indices!.length / 3 }, (_, triangle) => [0, 1, 2].map((side) => at(indices![triangle * 3 + side]!)) as [GroundPoint, GroundPoint, GroundPoint]);
}
const areaOf = (data: VertexData) => trianglesOf(data).reduce((sum, [a, b, c]) => sum + Math.abs(crossOf(a, b, c)) / 2, 0);
const isIn = (point: GroundPoint, corners: readonly GroundPoint[]) => {
  const sides = corners.map((from, index) => crossOf(from, corners[(index + 1) % corners.length]!, point));
  return sides.every((side) => side > 1e-6) || sides.every((side) => side < -1e-6);
};
const isCovered = (data: VertexData, point: GroundPoint) => trianglesOf(data).some((triangle) => isIn(point, triangle));
const areaIn = (corners: Opening) => Math.abs(corners.reduce((sum, { x, z }, index) => sum + x * corners[(index + 1) % corners.length]!.z - corners[(index + 1) % corners.length]!.x * z, 0)) / 2;

describe("ground that is cut open", () => {
  it.each([["one way round", OPENING], ["the other", OPENING.toReversed()]])("has a hole just as large as what was cut out, its corners told %s", (_, opening) => {
    const cut = cutOut(sheet(), [opening]);
    expect(areaOf(cut)).toBeCloseTo(SIZE ** 2 - areaIn(opening), 4);
    for (let x = 0.05; x < SIZE; x += 0.13) for (let z = 0.07; z < SIZE; z += 0.13) if (isIn({ x, z }, opening)) expect(isCovered(cut, { x, z })).toBe(false);
  });

  it("lies, faces and is painted at the new edges as it was there", () => {
    const { positions, uvs, colors, normals, indices } = cutOut(sheet(), [OPENING]);
    for (const corner of indices!) {
      const [x, y, z] = [0, 1, 2].map((axis) => positions![corner * 3 + axis]!) as [number, number, number];
      expect(y).toBeCloseTo(heightAt({ x, z }), 5);
      expect([uvs![corner * 2]! * SIZE, uvs![corner * 2 + 1]! * SIZE, colors![corner * 4]! * SIZE]).toEqual([expect.closeTo(x, 5), expect.closeTo(z, 5), expect.closeTo(x, 5)]);
      expect(normals![corner * 3 + 1]).toBe(1);
    }
    // Each still faces up.
    const turns = trianglesOf(cutOut(sheet(), [OPENING])).map(([a, b, c]) => Math.sign(crossOf(a, b, c)));
    expect(new Set(turns).size).toBe(1);
  });

  it("may be open in two places, and is whole where nothing is cut out", () => {
    const other = OPENING.map(({ x, z }) => ({ x: x + 1.2, z }));
    expect(areaOf(cutOut(sheet(), [OPENING, other]))).toBeCloseTo(SIZE ** 2 - 2 * areaIn(OPENING), 4);
    expect(cutOut(sheet(), []).indices).toEqual(sheet().indices);
    expect(cutOut(sheet(), [OPENING.map(({ x, z }) => ({ x: x + 50, z }))]).indices).toEqual(sheet().indices);
  });
});
