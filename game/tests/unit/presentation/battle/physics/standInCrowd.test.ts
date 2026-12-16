import { Vector3 } from "@babylonjs/core";
import type { Mesh } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { BAKE_FPS } from "../../../../../src/presentation/battle/babylon/physics/bench/bakeBody.ts";
import { placementOf, shownRow, StandInCrowd } from "../../../../../src/presentation/battle/babylon/physics/bench/standInCrowd.ts";
import type { StandingFighter } from "../../../../../src/presentation/battle/babylon/physics/bench/standInCrowd.ts";
import { bakedModel, physicsScene } from "./physicsWorld.ts";

const CLIP = { start: 10, end: 19 };

function fighter(id: string, wears: StandingFighter["wears"], clip = "idle"): StandingFighter {
  return { id, x: 2, z: -1, facing: Math.PI / 2, clip, offset: 3, wears };
}

describe("shownRow", () => {
  it("plays the clip's rows from the offset on, at the bake rate, and loops", () => {
    expect(shownRow(0, CLIP, 0)).toBe(10);
    expect(shownRow(0, CLIP, 3)).toBe(13);
    expect(shownRow(4 / BAKE_FPS, CLIP, 3)).toBe(17);
    const rows = Array.from({ length: 40 }, (_, frame) => shownRow(1 + frame / BAKE_FPS, CLIP, 0));
    expect(Math.min(...rows)).toBeGreaterThanOrEqual(CLIP.start);
    expect(Math.max(...rows)).toBeLessThanOrEqual(CLIP.end);
  });
});

describe("placementOf", () => {
  it("turns a fighter to face its way, then moves it to its spot", () => {
    const placement = placementOf(fighter("a", []));
    expect(Vector3.TransformCoordinates(Vector3.Zero(), placement).asArray()).toEqual([2, 0, -1]);
    const ahead = Vector3.TransformNormal(new Vector3(0, 0, 1), placement);
    expect(ahead.x).toBeCloseTo(1);
  });
});

describe("StandInCrowd", () => {
  it("draws each worn part once per fighter wearing it, and stops drawing a hidden fighter", async () => {
    const scene = await physicsScene();
    const model = await bakedModel(scene);
    const body = (name: string) => model.body.parts.findIndex((part) => part.name === name);
    const skin = { part: body("body"), color: [1, 0.8, 0.7, 1] as const };
    const boots = { part: body("boots"), color: [0.2, 0.1, 0, 1] as const };
    let seconds = 0;
    const crowd = new StandInCrowd(scene, model, [fighter("a", [skin, boots]), fighter("b", [skin])], () => seconds);
    scene.render();
    const drawn = (name: string) => model.body.parts[body(name)] as Mesh;
    expect([drawn("body").thinInstanceCount, drawn("boots").thinInstanceCount]).toEqual([2, 1]);
    expect(drawn("shirt").isEnabled()).toBe(false);
    crowd.hide("a");
    crowd.hide("a");
    seconds = 2;
    scene.render();
    expect([drawn("body").thinInstanceCount, drawn("boots").isEnabled()]).toEqual([1, false]);
    expect(drawn("body").bakedVertexAnimationManager!.time).toBe(2);
    expect(crowd.fighters().map((standing) => standing.id)).toEqual(["b"]);
    crowd.dispose();
  }, 60_000);

  it("tells where a fighter stands and which row it shows, and nothing of a fighter it doesn't draw", async () => {
    const scene = await physicsScene();
    const model = await bakedModel(scene);
    const crowd = new StandInCrowd(scene, model, [fighter("a", []), fighter("lost", [], "no such clip")], () => 1);
    const pose = crowd.poseOf("a")!;
    expect(pose.body).toBe(model.body);
    expect(pose.row).toBe(shownRow(1, model.clips.get("idle")!, 3));
    expect(pose.placement.equalsWithEpsilon(placementOf(fighter("a", [])))).toBe(true);
    expect(crowd.poseOf("nobody")).toBeUndefined();
    expect(crowd.poseOf("lost")).toBeUndefined();
    scene.render();
  }, 60_000);
});
