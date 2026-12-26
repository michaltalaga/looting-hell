import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Ray, Scene, Vector3 } from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { homeForWarband } from "../../../src/domain/model/home";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampStage } from "../../../src/presentation/camp/babylon/campStage";
import type { CampView } from "../../../src/presentation/camp/road/campView";
import { layRoad } from "../../../src/presentation/camp/road/roadPlan";
import { Whereabouts } from "../../../src/presentation/camp/road/whereabouts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building } from "../presentation/camp/campFixtures";

const PUBLIC = join(import.meta.dirname, "../../../public");
const ASPECT = 16 / 9;
/** Everywhere the player may go, and beyond, as the camp holds them: what is looked at, and from how far, which side and how high. */
const [ALONG, ASIDE, AWAY, TURNS, TILTS] = [[-10, 5, 14, 23, 30, 37, 44, 51, 58, 68], [-15, -10, -5, 0, 5, 10, 15], [4, 11, 27], [-2, -0.5, 0.5, 2], [0, 0.4, 2]];
const VIEWS: readonly CampView[] = ALONG.flatMap((z) => ASIDE.flatMap((x) => AWAY.flatMap((away) => TURNS.flatMap((turn) => TILTS.map((tilt) => ({ x, z, up: 1, away, turn, tilt }))))));
/** No wall may be nearer to the viewer's eyes than this, in metres: any nearer, and the picture would cut it open. */
const CLEAR = 0.5;
/** Long enough to be wherever they are bound. */
const [FRAMES, A_WHILE] = [6, 1];

let engine: NullEngine;
let scene: Scene;
let library: ModelLibrary;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  library = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
});
afterAll(() => {
  scene.dispose();
  engine.dispose();
});

/** Whether a mesh is part of a building. */
function isOfBuilding(mesh: AbstractMesh): boolean {
  for (let node = mesh.parent; node; node = node.parent) if (node.name.startsWith("building ")) return true;
  return false;
}

describe("looking about the camp", () => {
  it.each(LOOTING_HELL.warbandTypes.map(({ id }) => id))("never puts the viewer inside a building or the ground, wherever they go in %s's camp", { timeout: 60_000 }, async (id) => {
    const look = campLooks().lookFor(id);
    const { improvements } = homeForWarband(LOOTING_HELL.home, id);
    const plan = layRoad(improvements.map((improvement) => ({ id: improvement.id, heals: Boolean(look.lifeAt(improvement.id).beds) })));
    const drawing = { spotlight: () => undefined, ring: () => undefined, stand: () => undefined, openGround: () => undefined, still: () => undefined, update: () => undefined, strike: () => undefined, stir: () => undefined };
    const stage = new CampStage(scene, plan, look, library, () => drawing as never, new Whereabouts(), { changed: () => undefined, rested: () => undefined, hear: () => undefined, clear: () => ({ right: 0, up: 0, wide: 1, high: 1 }), still: () => true });
    stage.build(improvements.map(({ id: buildingId, levels }) => building(buildingId, levels.length)));
    await expect.poll(() => stage.loading).toBe(false);
    stage.update(0, ASPECT, true);
    const walls = stage.models.drawn.filter((mesh) => mesh.getTotalVertices() > 0 && isOfBuilding(mesh));
    expect(walls.length).toBeGreaterThanOrEqual(improvements.length);
    const ways = [Vector3.Up(), Vector3.Left(), Vector3.Right(), Vector3.Forward(), Vector3.Backward()];
    const inside = VIEWS.filter((view) => {
      stage.camera.goTo(view);
      for (let frame = 0; frame < FRAMES; frame++) stage.camera.update(A_WHILE, ASPECT);
      const { position } = stage.camera.camera;
      const isUnderRoof = walls.some((mesh) => new Ray(position, Vector3.Up(), 30).intersectsMesh(mesh, true).hit);
      const isAtWall = walls.some((mesh) => ways.some((way) => new Ray(position, way, CLEAR).intersectsMesh(mesh, true).hit));
      return isUnderRoof || isAtWall || position.y < plan.heightAt(position) + CLEAR;
    });
    expect(inside.map((view) => JSON.stringify(view))).toEqual([]);
  });
});
