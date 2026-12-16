import { FreeCamera, NullEngine, PhysicsMotionType, RawTexture, Scene, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { benchBoard } from "../../../../../src/presentation/battle/babylon/physics/bench/benchBoard.ts";
import { BlastFlashes } from "../../../../../src/presentation/battle/babylon/physics/blastFlashes.ts";
import { benchView } from "../../../../../src/presentation/battle/babylon/physics/bench/benchView.ts";
import { physicsScene } from "./physicsWorld.ts";

describe("the bench's scene", () => {
  it("has a camera over the crowd and light", () => {
    const scene = benchView(new NullEngine(), null);
    expect(scene.activeCamera).not.toBeNull();
    expect(scene.lights.length).toBeGreaterThan(0);
  });

  it("has ground and walls that stay put when hit", async () => {
    const scene = await physicsScene();
    const blocks = benchBoard(scene);
    expect(blocks.length).toBeGreaterThan(1);
    for (const block of blocks) expect(block.physicsBody?.getMotionType()).toBe(PhysicsMotionType.STATIC);
  });

  it("bursts fire and smoke where a bomb falls, and clears it away", async () => {
    const scene = await physicsScene();
    const burst = new BlastFlashes(scene, RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene)).at({ x: 3, z: -2 });
    expect((burst.emitter as Vector3).x).toBe(3);
    expect(burst.isStarted()).toBe(true);
  });

  it("keeps the texture every burst shares when one burst is cleared away, so later bombs still show", () => {
    const scene = new Scene(new NullEngine());
    new FreeCamera("camera", new Vector3(0, 5, -10), scene);
    const texture = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene);
    const flashes = new BlastFlashes(scene, texture);
    const first = flashes.at({ x: 0, z: 0 });
    // A NullEngine never draws particles, so the burst is told its last particle has died as Babylon would tell it.
    first.stop();
    first.onAnimationEnd?.();
    scene.render();
    expect(scene.particleSystems).not.toContain(first);
    const later = flashes.at({ x: 1, z: 1 });
    expect(later.particleTexture).toBe(texture);
    expect(scene.textures).toContain(texture);
  });
});
