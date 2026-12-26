import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Ray, Scene, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Node, TransformNode } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fitMatrix, heldModelOf } from "../../../src/presentation/battle/babylon/heldModel";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import type { CampPose } from "../../../src/presentation/camp/babylon/campBand";
import type { CampStage } from "../../../src/presentation/camp/babylon/campStage";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { campStageOf } from "../support/campStages";

const PUBLIC = join(import.meta.dirname, "../../../public");
const readModel = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
/** More than a gathering has seats for, so that somebody is at every anvil there is. */
const BAND = 30;
const LEVELS = [1, 2, 3];
/** One round of hammering takes less than this, in seconds, and is looked at so often. */
const ROUND = 3;
const LOOKS_A_SECOND = 25;
/** How far beside the middle of the piece a blow may land, and how far over the anvil: on the piece, which is up to 3 cm thick. In metres. */
const BESIDE = 0.06;
const OVER = { least: 0, most: 0.045 };
/** The anvil's face is under the piece, this far to every side of the blow, and so near to it. */
const FACE = 0.05;
const NEAR = 0.015;

let scene: Scene;
let library: ModelLibrary;
beforeEach(() => {
  scene = new Scene(new NullEngine());
  library = new ModelLibrary(scene, readModel);
});
afterEach(() => {
  vi.restoreAllMocks();
  scene.getEngine().dispose();
});

/** The lowest that anything in somebody's hands reaches now: the middle of the hammer's face, as it lands flat. */
async function lowestHeld({ held, body, row, placement }: CampPose): Promise<Vector3> {
  const corners = await Promise.all(held.map(async (part) => {
    const model = heldModelOf(await library.get(part.model), () => undefined);
    const socket = body.rows.socketOf(body.rows.read(row), part.bone)!;
    const inHand = fitMatrix(part, model.length).multiply(socket).multiply(placement);
    return model.corners.map((corner) => Vector3.TransformCoordinates(corner, inHand));
  }));
  const all = corners.flat();
  const bottom = Math.min(...all.map(({ y }) => y));
  const face = all.filter(({ y }) => y < bottom + 0.012);
  return face.reduce((sum, corner) => sum.add(corner), Vector3.Zero()).scale(1 / face.length);
}

/** How high the first thing under a spot is, but for the pieces on the anvils. */
function metUnder(stage: CampStage, x: number, y: number, z: number): number {
  const ray = new Ray(new Vector3(x, y + 0.2, z), new Vector3(0, -1, 0), 2);
  const meshes = stage.models.names.filter((name) => !name.startsWith("work ")).flatMap((name): readonly AbstractMesh[] => stage.models.meshesOf(name) ?? []);
  return Math.max(...meshes.flatMap((mesh) => ray.intersectsMesh(mesh).pickedPoint?.y ?? []));
}

/** Where a thing stands. */
function lies(stage: CampStage, name: string): Vector3 {
  let node: Node = stage.models.meshesOf(name)![0]!;
  while (node.parent) node = node.parent;
  return (node as TransformNode).absolutePosition;
}

describe("whoever beats iron in the camp", () => {
  it("hits the piece that lies on an anvil, with a hammer, whoever they are and at every level of the forge", { timeout: 120_000 }, async () => {
    const shown = vi.spyOn(CampBand.prototype, "show");
    const beaten: string[] = [];
    for (const { id: warbandId, recruits } of LOOTING_HELL.warbandTypes) {
      const { stage, look, improvements } = campStageOf(warbandId, scene, library);
      const band = Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId: recruits[index % recruits.length]!.id, leader: index === 0 }));
      const hammer = look.figureOf({ villagerId: "smith" })!.held;
      for (const level of LEVELS) {
        const buildings = improvements.map(({ id, levels }) => building(id, Math.min(level, levels.length)));
        stage.build(buildings);
        stage.settle({ buildings, band, dead: [], lastBattle: YET_TO_FIGHT, missions: [], selected: null }, false);
        const cast = () => shown.mock.lastCall![0];
        await expect.poll(() => {
          stage.update(0, 1, true);
          return !stage.loading && stage.band.poses.length === cast().length;
        }).toBe(true);
        const hammerers = cast().filter(({ pose }) => pose.clip === "hammer").map(({ id }) => id);
        expect(stage.models.names.filter((name) => name.startsWith("work ")).toSorted()).toEqual(hammerers.map((id) => `work ${id}`).toSorted());
        const blows = new Map<string, Vector3>();
        for (let look = 0; look < ROUND * LOOKS_A_SECOND; look += 1) {
          stage.update(1 / LOOKS_A_SECOND, 1, true);
          for (const pose of stage.band.poses.filter(({ id }) => hammerers.includes(id))) {
            expect(pose.held.map(({ model }) => model), pose.id).toEqual(hammer.map(({ model }) => model));
            const spot = await lowestHeld(pose);
            if (spot.y < (blows.get(pose.id)?.y ?? Infinity)) blows.set(pose.id, spot);
          }
        }
        for (const [id, blow] of blows) {
          const at = lies(stage, `work ${id}`);
          const where = `${warbandId}'s ${id} at level ${level}`;
          expect(Math.hypot(blow.x - at.x, blow.z - at.z), `${where}: beside the piece`).toBeLessThan(BESIDE);
          expect(blow.y - at.y, `${where}: over the anvil`).toBeGreaterThan(OVER.least);
          expect(blow.y - at.y, `${where}: over the anvil`).toBeLessThan(OVER.most);
          for (const [x, z] of [[0, 0], [FACE, 0], [-FACE, 0], [0, FACE], [0, -FACE]] as const) expect(Math.abs(metUnder(stage, at.x + x, at.y, at.z + z) - at.y), `${where}: the anvil's face, ${x} and ${z} beside the blow`).toBeLessThan(NEAR);
          beaten.push(`${id} at level ${level}`);
        }
      }
    }
    // The smith at each of his anvils, and somebody of the band at the one where they gather.
    expect(beaten).toEqual(expect.arrayContaining(LEVELS.map((level) => `smith at level ${level}`)));
    expect(beaten.some((who) => !who.startsWith("smith"))).toBe(true);
  });
});
