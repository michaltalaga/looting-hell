import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { WIND } from "../../../src/presentation/battle/babylon/wind/looseCloth";

const CAMP = join(import.meta.dirname, "../../../public/models/camp");
const FILES = readdirSync(CAMP).filter((file) => file.endsWith(".glb") && !file.startsWith("clips-"));
/** What a player sees flags, banners or bandages on (Michal, 2026-12-27: stiff ones look wrong). */
const FLAGGED = ["bell-of-alarms-1", "bell-of-alarms-2", "bonesetters-tent-1", "bonesetters-tent-2", "bridge", "drill-yard-1", "drill-yard-2", "tent-lines-1", "tent-lines-2", "tap-house"].map((name) => `${name}.glb`);
/** A corner this near to where its cloth is held is held itself; and how far a corner's place may be off what is noted of it, as cloth is modelled with folds and slants, in metres. */
const HELD = 0.02;
const FOLDS = 0.15;

let engine: NullEngine;
let scene: Scene;
let library: ModelLibrary;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  library = new ModelLibrary(scene, (file) => Promise.resolve(new Uint8Array(readFileSync(join(CAMP, file)))));
});

afterAll(() => {
  scene.dispose();
  engine.dispose();
});

interface Corner {
  readonly at: readonly [number, number, number];
  readonly way: readonly [number, number];
  readonly far: number;
}

/** The loose cloths of a mesh, each its corners: all that wave in one time and one way, one after another. */
function clothsOf(mesh: AbstractMesh): readonly (readonly Corner[])[] {
  const [places, wind] = [mesh.getVerticesData("position") ?? [], mesh.getVerticesData(WIND) ?? []];
  const cloths = new Map<string, Corner[]>();
  for (let corner = 0; corner * 4 < wind.length; corner += 1) {
    const [x, z, far, own] = [0, 1, 2, 3].map((index) => wind[corner * 4 + index]!) as [number, number, number, number];
    if (x === 0 && z === 0) continue;
    const cloth = cloths.get(`${own}`) ?? [];
    cloth.push({ at: [places[corner * 3]!, places[corner * 3 + 1]!, places[corner * 3 + 2]!], way: [x, z], far });
    cloths.set(`${own}`, cloth);
  }
  return [...cloths.values()];
}

const meanOf = (numbers: readonly number[]): number => numbers.reduce((sum, one) => sum + one, 0) / numbers.length;

describe("the flags and loose cloths of the camp's models", () => {
  it("are noted on all that has some", async () => {
    for (const file of FLAGGED) expect((await library.get(file)).meshes.flatMap(clothsOf).length, file).toBeGreaterThan(0);
  });

  it.each(FILES)("lie in %s where its note says they are held and hang or stream, or the wind would tear at its planks", async (file) => {
    for (const cloth of (await library.get(file)).meshes.flatMap(clothsOf)) {
      const held = cloth.filter(({ far }) => Math.abs(far) < HELD);
      expect(held.length).toBeGreaterThan(1);
      expect(held.length).toBeLessThan(cloth.length);
      const [x, y, z] = [0, 1, 2].map((axis) => meanOf(held.map(({ at }) => at[axis as 0 | 1 | 2]))) as [number, number, number];
      const streams = cloth.some(({ far }) => far > 0);
      for (const { at, way, far } of cloth) {
        expect(Math.hypot(...way)).toBeCloseTo(1, 2);
        const from = streams ? (at[0] - x) * way[0] + (at[2] - z) * way[1] : y - at[1];
        expect(Math.abs(from - Math.abs(far)), `a corner ${far} m from where it is held`).toBeLessThan(FOLDS);
      }
    }
  });
});
