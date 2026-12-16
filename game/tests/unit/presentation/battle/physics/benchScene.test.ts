import { NullEngine, PhysicsMotionType, RawTexture, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { benchBoard } from "../../../../../src/presentation/battle/babylon/physics/bench/benchBoard.ts";
import { BlastFlashes } from "../../../../../src/presentation/battle/babylon/physics/bench/blastFlashes.ts";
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
    expect(burst.disposeOnStop).toBe(true);
  });
});
