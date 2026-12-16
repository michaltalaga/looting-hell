import type { Mesh, Scene } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { SeededRandom } from "../../../../../src/infrastructure/random/seededRandom.ts";
import { benchBoard } from "../../../../../src/presentation/battle/babylon/physics/bench/benchBoard.ts";
import { StandInCrowd } from "../../../../../src/presentation/battle/babylon/physics/bench/standInCrowd.ts";
import type { StandingFighter } from "../../../../../src/presentation/battle/babylon/physics/bench/standInCrowd.ts";
import { STANDARD_TUNING } from "../../../../../src/presentation/battle/babylon/physics/effectsTuning.ts";
import type { EffectsTuning } from "../../../../../src/presentation/battle/babylon/physics/effectsTuning.ts";
import { RagdollEffects } from "../../../../../src/presentation/battle/babylon/physics/ragdollEffects.ts";
import { bakedModel, physicsScene, renderFrames, STEP } from "./physicsWorld.ts";

const PARTS = STANDARD_TUNING.profile.parts.length;
const PUSH = { x: 4, y: 3, z: 0 };
/** Long enough for anything thrown to land: the longest flight, in frames, and some. */
const UNTIL_LANDED = Math.ceil(STANDARD_TUNING.rest.longest / STEP) + 20;

interface Bench {
  readonly scene: Scene;
  readonly crowd: StandInCrowd;
  readonly effects: RagdollEffects;
}

async function bench(ids: readonly string[], tuning: Partial<EffectsTuning> = {}): Promise<Bench> {
  const scene = await physicsScene();
  benchBoard(scene);
  const model = await bakedModel(scene);
  const wears = model.body.parts.map((_, part) => ({ part, color: [1, 1, 1, 1] as const }));
  const fighters: StandingFighter[] = ids.map((id, index) => ({ id, x: index * 2, z: 0, facing: 0, clip: "idle", offset: 0, wears }));
  const crowd = new StandInCrowd(scene, model, fighters, () => 0);
  let clock = 0;
  const effects = new RagdollEffects(scene, crowd, new SeededRandom(1), { now: () => clock++ }, { ...STANDARD_TUNING, ...tuning }, () => STEP);
  return { scene, crowd, effects };
}

/** The heights of a fighter's remains' parts, while they have physics. */
function heights(scene: Scene, fighterId: string): number[] {
  return Array.from({ length: PARTS }, (_, part) => scene.getTransformNodeByName(`remains-${fighterId}-${part}`)?.position.y).filter((y) => y !== undefined);
}

const layerMesh = (scene: Scene, layer: string) => scene.getMeshByName(`remains-man-${layer}-body`) as Mesh;

describe("RagdollEffects", () => {
  it("throws a fighter as a ragdoll that the crowd no longer draws, which falls onto the board and comes to rest", async () => {
    const { scene, crowd, effects } = await bench(["a", "b"]);
    expect(effects.throwFighter("a", PUSH)).toBe(true);
    expect(crowd.fighters().map((fighter) => fighter.id)).toEqual(["b"]);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 1, flyingPieces: 0, lying: 0, bodies: PARTS });
    const lowest: number[] = [];
    for (let frame = 0; frame < UNTIL_LANDED && effects.stats().lying === 0; frame++) {
      renderFrames(scene, 1);
      lowest.push(Math.min(...heights(scene, "a"), Infinity));
    }
    expect(Math.min(...lowest)).toBeGreaterThan(-0.05);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 0, lying: 1, bodies: 0 });
  }, 60_000);

  it("draws remains in the air from one layer and remains at rest from another", async () => {
    const { scene, effects } = await bench(["a"]);
    effects.throwFighter("a", PUSH);
    renderFrames(scene, 1);
    expect(layerMesh(scene, "ragdolls-flying").isEnabled()).toBe(true);
    expect(layerMesh(scene, "ragdolls-flying").thinInstanceCount).toBe(1);
    expect(layerMesh(scene, "ragdolls-lying").isEnabled()).toBe(false);
    renderFrames(scene, UNTIL_LANDED);
    expect(layerMesh(scene, "ragdolls-flying").isEnabled()).toBe(false);
    expect(layerMesh(scene, "ragdolls-lying").thinInstanceCount).toBe(1);
  }, 60_000);

  it("leaves a fighter nobody draws alone", async () => {
    const { effects } = await bench(["a"]);
    expect(effects.throwFighter("nobody", PUSH)).toBe(false);
    expect(effects.tearApart("nobody", PUSH)).toBe(false);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 0, flyingPieces: 0, lying: 0 });
  }, 60_000);

  it("tears a fighter apart into one piece per part, which fly apart", async () => {
    const { scene, crowd, effects } = await bench(["a"]);
    expect(effects.tearApart("a", PUSH)).toBe(true);
    expect(crowd.fighters()).toEqual([]);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 0, flyingPieces: PARTS, bodies: PARTS });
    renderFrames(scene, 20);
    const nodes = Array.from({ length: PARTS }, (_, part) => scene.getTransformNodeByName(`remains-a-${part}`)!.position);
    const spread = Math.max(...nodes.map((a) => Math.max(...nodes.map((b) => a.subtract(b).length()))));
    expect(spread).toBeGreaterThan(1);
  }, 60_000);

  it("tears a thrown ragdoll apart in mid-air", async () => {
    const { scene, effects } = await bench(["a"]);
    effects.throwFighter("a", PUSH);
    renderFrames(scene, 5);
    effects.tearApart("a", PUSH);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 0, flyingPieces: PARTS, bodies: PARTS });
  }, 60_000);

  it("pushes remains already in the air again rather than making a second ragdoll", async () => {
    const { effects } = await bench(["a"]);
    effects.throwFighter("a", PUSH);
    effects.throwFighter("a", PUSH);
    effects.tearApart("a", PUSH);
    effects.tearApart("a", PUSH);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 0, flyingPieces: PARTS, bodies: PARTS });
  }, 60_000);

  it("gives remains at rest their physics back when they are hit again", async () => {
    const { scene, effects } = await bench(["a", "b"]);
    effects.throwFighter("a", PUSH);
    effects.tearApart("b", PUSH);
    renderFrames(scene, UNTIL_LANDED);
    expect(effects.stats()).toMatchObject({ lying: 2, bodies: 0 });
    effects.throwFighter("a", PUSH);
    effects.tearApart("b", PUSH);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 1, flyingPieces: PARTS, lying: 0 });
  }, 60_000);

  it("keeps no more ragdolls in the air than the tuning allows: the oldest lands where it is", async () => {
    const { effects } = await bench(["a", "b", "c"], { flyingRagdolls: 2 });
    for (const id of ["a", "b", "c"]) effects.throwFighter(id, PUSH);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 2, lying: 1 });
  }, 60_000);

  it("keeps no more remains at rest than the tuning allows: the oldest vanish", async () => {
    const { scene, effects } = await bench(["a", "b", "c"], { lying: 2 });
    for (const id of ["a", "b", "c"]) effects.throwFighter(id, PUSH);
    renderFrames(scene, UNTIL_LANDED);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 0, lying: 2 });
    expect(effects.throwFighter("a", PUSH)).toBe(false);
  }, 60_000);

  it("puts no more remains to rest in one step than the tuning allows", async () => {
    const { scene, effects } = await bench(["a", "b", "c"], { landingsPerStep: 1, rest: { ...STANDARD_TUNING.rest, longest: STEP } });
    for (const id of ["a", "b", "c"]) effects.throwFighter(id, PUSH);
    const lying = Array.from({ length: 3 }, () => {
      renderFrames(scene, 1);
      return effects.stats().lying;
    });
    expect(lying).toEqual([1, 2, 3]);
  }, 60_000);

  it("rehearses a throw out of sight while getting ready for a body, then clears it away", async () => {
    const { scene, crowd, effects } = await bench(["a"]);
    const body = crowd.poseOf("a")!.body;
    const rehearsing = () => scene.transformNodes.filter((node) => node.name.startsWith("remains-rehearsal-")).length;
    effects.prepare(body);
    expect(rehearsing()).toBe(2 * PARTS);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 0, flyingPieces: 0, bodies: 0 });
    renderFrames(scene, STANDARD_TUNING.rehearsalSteps);
    expect(rehearsing()).toBe(0);
  }, 60_000);

  it("measures the physics step and the pose work with its stopwatch", async () => {
    const { scene, effects } = await bench(["a"]);
    effects.throwFighter("a", PUSH);
    renderFrames(scene, 1);
    expect(effects.stats().physicsMs).toBeGreaterThan(0);
    expect(effects.stats().poseMs).toBeGreaterThan(0);
  }, 60_000);

  it("takes every body and layer away when disposed", async () => {
    const { scene, crowd, effects } = await bench(["a", "b"]);
    effects.prepare(crowd.poseOf("a")!.body);
    effects.throwFighter("a", PUSH);
    effects.tearApart("b", PUSH);
    renderFrames(scene, 1);
    effects.dispose();
    expect(scene.transformNodes.filter((node) => node.name.startsWith("remains-"))).toEqual([]);
    expect(scene.meshes.filter((mesh) => mesh.name.startsWith("remains-"))).toEqual([]);
    expect(effects.stats()).toMatchObject({ flyingRagdolls: 0, flyingPieces: 0, lying: 0 });
    renderFrames(scene, 1);
  }, 60_000);
});
