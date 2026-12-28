import type { AbstractMesh } from "@babylonjs/core";
import { Ray, Vector3 } from "@babylonjs/core";
import { afterAll, describe, expect, it } from "vitest";
import { engineVector } from "../../../src/presentation/battle/babylon/engineSpace";
import type { CampView } from "../../../src/presentation/camp/road/campView";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { buildingsAt } from "../presentation/camp/campFixtures";
import { campStageOf } from "../support/campStages";
import { sceneOfModels } from "../support/sceneOfModels";

const ASPECT = 16 / 9;
/** Everywhere the player may go, and beyond, as the camp holds them: what is looked at, and from how far, which side and how high. */
const [ALONG, ASIDE, AWAY, TURNS, TILTS] = [[-10, 5, 14, 23, 30, 37, 44, 51, 58, 68], [-15, -10, -5, 0, 5, 10, 15], [4, 11, 27], [-2, -0.5, 0.5, 2], [0, 0.4, 2]];
const VIEWS: readonly CampView[] = ALONG.flatMap((z) => ASIDE.flatMap((x) => AWAY.flatMap((away) => TURNS.flatMap((turn) => TILTS.map((tilt) => ({ x, z, up: 1, away, turn, tilt }))))));
/** No wall may be nearer to the viewer's eyes than this, in metres: any nearer, and the picture would cut it open. */
const CLEAR = 0.5;
/** Long enough to be wherever they are bound. */
const [FRAMES, A_WHILE] = [6, 1];

const models = sceneOfModels(afterAll);

/** Whether a mesh is part of a building. */
function isOfBuilding(mesh: AbstractMesh): boolean {
  for (let node = mesh.parent; node; node = node.parent) if (node.name.startsWith("building ")) return true;
  return false;
}

describe("looking about the camp", () => {
  it.each(LOOTING_HELL.warbandTypes.map(({ id }) => id))("never puts the viewer inside a building or the ground, wherever they go in %s's camp", async (id) => {
    const { stage, plan, improvements } = campStageOf(id, models);
    stage.build(buildingsAt(improvements, Infinity));
    await expect.poll(() => stage.loading).toBe(false);
    stage.update(0, ASPECT, true);
    const walls = stage.models.drawn.filter((mesh) => mesh.getTotalVertices() > 0 && isOfBuilding(mesh));
    expect(walls.length).toBeGreaterThanOrEqual(improvements.length);
    const ways = [Vector3.Up(), Vector3.Left(), Vector3.Right(), Vector3.Forward(), Vector3.Backward()];
    const inside = VIEWS.filter((view) => {
      stage.camera.goTo(view);
      for (let frame = 0; frame < FRAMES; frame++) stage.camera.update(A_WHILE, ASPECT);
      const position = engineVector(stage.camera.eye.at);
      const isUnderRoof = walls.some((mesh) => new Ray(position, Vector3.Up(), 30).intersectsMesh(mesh, true).hit);
      const isAtWall = walls.some((mesh) => ways.some((way) => new Ray(position, way, CLEAR).intersectsMesh(mesh, true).hit));
      return isUnderRoof || isAtWall || position.y < plan.heightAt(position) + CLEAR;
    });
    expect(inside.map((view) => JSON.stringify(view))).toEqual([]);
  });
});
