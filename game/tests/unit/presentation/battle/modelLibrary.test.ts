import { NullEngine, PBRMaterial, PointLight, Scene, Vector3 } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { takeLights } from "../../../../src/presentation/battle/babylon/lightCap";
import { ModelLibrary } from "../../../../src/presentation/battle/babylon/modelLibrary";
import { tinyFigure, tinyPart } from "../../admin/stage/tinyModels";

let engine: NullEngine;
let scene: Scene;
let reads: string[];
let library: ModelLibrary;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  reads = [];
  library = new ModelLibrary(scene, (url) => {
    reads.push(url);
    return Promise.resolve(tinyPart());
  });
});

afterEach(() => engine.dispose());

describe("the models a scene is made of", () => {
  it("are read once each, however often they are asked for", async () => {
    const first = library.get("/sword.glb");
    expect(library.loading).toBe(true);
    expect(await library.get("/sword.glb")).toBe(await first);
    expect(reads).toEqual(["/sword.glb"]);
    expect(library.loading).toBe(false);
  });

  it("are read again where they couldn't be read at first", async () => {
    let isOnline = false;
    const flaky = new ModelLibrary(scene, () => (isOnline ? Promise.resolve(tinyPart()) : Promise.reject(new Error("offline"))));
    await expect(flaky.get("/sword.glb")).rejects.toThrow();
    expect(flaky.loading).toBe(false);
    isOnline = true;
    expect((await flaky.get("/sword.glb")).meshes.length).toBeGreaterThan(0);
  });

  it("keep still: nobody sees the original of a figure, so none of its moves plays", async () => {
    const figures = new ModelLibrary(scene, () => Promise.resolve(tinyFigure()));
    const { animationGroups } = await figures.get("/fighter.glb");
    expect(animationGroups.length).toBeGreaterThan(0);
    expect(animationGroups.filter(({ isStarted }) => isStarted)).toEqual([]);
    expect(scene.animatables).toEqual([]);
  });

  it("leave the lights every material takes as they were set, so no shader is made again", async () => {
    for (let lamp = 0; lamp < 12; lamp += 1) new PointLight(`lamp ${lamp}`, Vector3.Zero(), scene);
    const wall = new PBRMaterial("wall", scene);
    takeLights(wall, 5);
    const [sword] = (await library.get("/sword.glb")).materials as [PBRMaterial];
    const before = sword.maxSimultaneousLights;
    await library.get("/shield.glb");
    expect(wall.maxSimultaneousLights).toBe(5);
    expect(sword.maxSimultaneousLights).toBe(before);
    expect(before).toBeLessThan(scene.lights.length);
    // It can still be set anew.
    takeLights(wall, 6);
    expect(wall.maxSimultaneousLights).toBe(6);
  });
});
