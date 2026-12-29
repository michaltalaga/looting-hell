import { ArcRotateCamera, Color3, Color4, DirectionalLight, Mesh, NullEngine, ParticleSystem, PointLight, Scene, Vector3 } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hexesOver } from "../../../../src/composition/battlefieldProviders";
import type { Glow } from "../../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { stillAir } from "../../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { HELL_DUSK, HellAtmosphere } from "../../../../src/presentation/battle/babylon/atmosphere/hellAtmosphere";
import { applyLook } from "../../../../src/presentation/battle/babylon/atmosphere/particleLook";
import { gradePicture, GRIM_GRADE } from "../../../../src/presentation/battle/babylon/atmosphere/pictureGrading";
import { BoardView } from "../../../../src/presentation/battle/babylon/boardView";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import { ModelLibrary } from "../../../../src/presentation/battle/babylon/modelLibrary";
import { slabGround } from "../../../../src/presentation/battle/babylon/slabGround";
import { propOf } from "../../support/battleFixtures";
import { shownBoard } from "../../support/battleShown";

let engine: NullEngine;
let scene: Scene;
let camera: ArcRotateCamera;
let moon: DirectionalLight;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  camera = new ArcRotateCamera("camera", 0, 1, 30, Vector3.Zero(), scene);
  moon = new DirectionalLight("moon", new Vector3(0.35, -0.42, -0.84), scene);
  scene.fogColor = new Color3(0.2, 0.2, 0.3);
  scene.clearColor = new Color4(0, 0, 0.05, 1);
});

afterEach(() => engine.dispose());

const BOARD = shownBoard({ width: 30, depth: 20 });

function glow(propId: string, x: number, width: number, light: PointLight | null): Glow {
  return { propId, at: new Vector3(x, 1, 5), width, colour: new Color3(1, 0.5, 0.2), light };
}

const hell = () => new HellAtmosphere({ scene, camera, moon }, { bloom: false });
const systems = () => scene.particleSystems.length;

describe("the air over a board", () => {
  it("burns a few particle systems for each kind of glowing prop however many there are", () => {
    const atmosphere = hell();
    const lamps = Array.from({ length: 6 }, (_, index) => glow("lamp", index * 4, 0.5, null));
    atmosphere.show(BOARD, [...lamps, glow("brazier", 3, 0.7, null)]);
    const withTwoKinds = systems();
    atmosphere.show(BOARD, [glow("lamp", 2, 0.5, null)]);
    const withOneKind = systems();
    atmosphere.show(BOARD, []);
    // Fire, sparks and smoke per kind of prop; then the embers round the board.
    expect(withTwoKinds - withOneKind).toBe(3);
    expect(withOneKind - systems()).toBe(3);
    expect(systems()).toBe(1);
    expect(scene.particleSystems.every((system) => system.isStarted())).toBe(true);
  });

  it("burns bigger fires on wider props: a brazier's flames grow larger than a lantern's", () => {
    const atmosphere = hell();
    atmosphere.show(BOARD, [glow("lantern", 2, 0.35, null)]);
    const small = Math.max(...scene.particleSystems.filter((system) => system.name.includes("flames")).map((system) => system.getCapacity()));
    atmosphere.show(BOARD, [glow("brazier", 2, 0.7, null)]);
    const big = Math.max(...scene.particleSystems.filter((system) => system.name.includes("flames")).map((system) => system.getCapacity()));
    expect(big).toBeGreaterThan(small);
  });

  it("turns a glow's light into firelight above its fire, flickering and swaying but never far from it", () => {
    const light = new PointLight("lamp", new Vector3(0, 1, 5), scene);
    light.intensity = 1;
    const atmosphere = hell();
    atmosphere.show(BOARD, [glow("brazier", 0, 0.7, light)]);
    expect(light.intensity).toBeGreaterThan(1);
    const hangs = light.position.clone();
    expect(hangs.y).toBeGreaterThan(1);
    const seen = new Set<number>();
    for (let frame = 0; frame < 30; frame++) {
      atmosphere.update(1 / 30, false);
      seen.add(Math.round(light.intensity * 100));
      expect(Vector3.Distance(light.position, hangs)).toBeLessThan(0.2);
    }
    expect(seen.size).toBeGreaterThan(5);
    const brightest = Math.max(...seen) / 100;
    expect(Math.min(...seen) / 100).toBeGreaterThan(brightest * 0.6);
  });

  it("grades the picture inside each material when there is no pass of its own", () => {
    hell();
    const grading = scene.imageProcessingConfiguration;
    expect(grading.toneMappingEnabled).toBe(true);
    expect(grading.exposure).toBeGreaterThan(1);
    expect(grading.vignetteEnabled).toBe(true);
    expect(grading.applyByPostProcess).toBe(false);
  });

  it("with bloom, grades in a pass of its own that also makes bright things glow, taken away with it", () => {
    const pass = gradePicture(scene, camera, GRIM_GRADE, true);
    expect(scene.postProcessRenderPipelineManager.supportedPipelines.length).toBe(1);
    pass.dispose();
    expect(scene.postProcessRenderPipelineManager.supportedPipelines.length).toBe(0);
  });

  it("shows the picture in squares last of all, once it is graded and glows, with or without a pass for that", () => {
    const passes = () => camera._postProcesses.filter((pass) => pass !== null);
    const sharp = [true, false].map((bloom) => {
      const pass = gradePicture(scene, camera, GRIM_GRADE, bloom);
      const count = passes().length;
      pass.dispose();
      return count;
    });
    for (const [index, bloom] of [true, false].entries()) {
      const pass = gradePicture(scene, camera, { ...GRIM_GRADE, squares: 2 }, bloom);
      expect(passes()).toHaveLength(sharp[index]! + 1);
      expect(passes().at(-1)?.name).toBe("inSquares");
      pass.dispose();
      expect(passes()).toEqual([]);
    }
  });

  it("still air adds nothing", () => {
    const atmosphere = stillAir({ scene, camera, moon });
    atmosphere.show(BOARD, [glow("lamp", 2, 0.5, null)]);
    atmosphere.update(1, false);
    atmosphere.dispose();
    expect(systems()).toBe(0);
    expect(scene.meshes).toHaveLength(0);
  });
});

describe("hell round the board", () => {
  const dusk = () => new HellAtmosphere({ scene, camera, moon }, { bloom: false, light: HELL_DUSK });

  it("wraps the board in smoke wherever the camera looks, within its sight, drawn before all else that is see-through", () => {
    const atmosphere = hell();
    atmosphere.show(BOARD, []);
    const smoke = scene.getMeshByName("hell smoke") as Mesh;
    expect(smoke.infiniteDistance).toBe(true);
    expect(smoke.scaling.x).toBeGreaterThan(Math.hypot(BOARD.width, BOARD.depth));
    expect(smoke.applyFog).toBe(false);
    expect(smoke.material?.needAlphaBlending()).toBe(true);
    expect(smoke.alphaIndex).toBeLessThan(new Mesh("another", scene).alphaIndex);
  });

  it("lets no ember rise above the ground, where there is no fire it could come from", () => {
    hell().show(BOARD, []);
    const embers = scene.particleSystems[0] as ParticleSystem;
    let highest = -Infinity;
    for (let step = 0; step < 600; step++) {
      embers.animate(true);
      for (const { position } of embers.particles) highest = Math.max(highest, position.y);
    }
    expect(highest).toBeGreaterThan(-Infinity);
    expect(highest).toBeLessThanOrEqual(0);
  });

  it("sends embers up from under the board and past its edges, and burns the board's own fires", () => {
    const atmosphere = hell();
    atmosphere.show(BOARD, []);
    expect(systems()).toBe(1);
    const embers = scene.particleSystems[0] as ParticleSystem;
    expect((embers.emitter as Vector3).y).toBeLessThan(0);
    expect(embers.minEmitBox.x).toBeLessThan(-BOARD.width / 2);
    expect(Math.min(embers.direction1.y, embers.direction2.y)).toBeGreaterThan(0);
    atmosphere.show(BOARD, [glow("lamp", 2, 0.5, null)]);
    expect(systems()).toBeGreaterThan(1);
  });

  it("lights the board strongly from above, so shadows show, at dusk too", () => {
    for (const atmosphere of [hell(), dusk()]) {
      moon.intensity = 1;
      atmosphere.show(BOARD, []);
      expect(moon.intensity).toBeGreaterThan(1);
      atmosphere.dispose();
    }
  });

  it("drifts ash and mist over the board at dusk, and takes them away again", () => {
    const day = hell();
    day.show(BOARD, []);
    const byDay = systems();
    day.dispose();
    const atmosphere = dusk();
    atmosphere.show(BOARD, []);
    atmosphere.update(1, false);
    expect(systems()).toBeGreaterThan(byDay);
    atmosphere.dispose();
    expect(systems()).toBe(0);
  });

  it("takes everything it made away again", () => {
    const before = [scene.meshes.length, scene.textures.length, scene.materials.length];
    const atmosphere = hell();
    atmosphere.show(BOARD, [glow("lamp", 2, 0.5, null)]);
    atmosphere.update(1, false);
    atmosphere.dispose();
    expect(systems()).toBe(0);
    expect([scene.meshes.length, scene.textures.length, scene.materials.length]).toEqual(before);
  });
});

describe("a particle look", () => {
  it("sets colours and sizes over life, or ranges of them, scaled, and how particles move and blend", () => {
    const system = new ParticleSystem("test", 10, scene);
    applyLook(
      system,
      {
        colours: [[0, new Color4(1, 0, 0, 1)]],
        sizes: [[0, 1, 2]],
        life: [1, 2],
        direction: [Vector3.Up(), Vector3.Up()],
        speed: [3, 4],
        gravity: Vector3.Down(),
        spin: [-1, 1],
        glows: true,
        streaks: true,
        warm: { cycles: 5, step: 2 },
      },
      2,
    );
    expect(system.getColorGradients()).toHaveLength(1);
    expect(system.getSizeGradients()?.[0]?.factor1).toBe(2);
    expect(system.getSizeGradients()?.[0]?.factor2).toBe(4);
    expect([system.minLifeTime, system.maxLifeTime, system.minEmitPower, system.maxEmitPower]).toEqual([1, 2, 3, 4]);
    expect(system.blendMode).toBe(ParticleSystem.BLENDMODE_ADD);
    expect(system.billboardMode).toBe(ParticleSystem.BILLBOARDMODE_STRETCHED);
    expect(system.preWarmCycles).toBe(5);
    const plain = new ParticleSystem("plain", 10, scene);
    applyLook(plain, { colour: { first: new Color4(1, 1, 1, 1), second: new Color4(0, 0, 0, 1), dead: new Color4(0, 0, 0, 0) }, size: [1, 2], life: [1, 1], direction: [Vector3.Up(), Vector3.Up()], speed: [1, 1], gravity: Vector3.Zero(), glows: false }, 3);
    expect([plain.minSize, plain.maxSize]).toEqual([3, 6]);
    expect(plain.blendMode).toBe(ParticleSystem.BLENDMODE_STANDARD);
  });
});

describe("the board's glows", () => {
  it("tells where each glowing piece's fire burns, the widest first lit by real lights, the rest left dark", async () => {
    const lantern = propOf("lantern", { width: 0.4, height: 3 }, { kind: "light", glow: "#ffaa33", fires: [{ right: 0, front: 0, height: 2.7, width: 0.3 }] });
    const brazier = propOf("brazier", { width: 0.7, height: 1 }, { kind: "light", glow: "#ff5522", fires: [{ right: 0, front: 0, height: 0.9, width: 0.7 }] });
    const board = shownBoard({
      pieces: [
        ...Array.from({ length: 8 }, (_, index) => ({ propId: "lantern", at: { x: 1 + index * 2, z: 6 }, turn: 0 as const })),
        { propId: "brazier", at: { x: 10, z: 12 }, turn: 0 },
      ],
    });
    const surfaces = new FlatSurfaces(scene);
    const view = new BoardView(scene, slabGround(hexesOver)(scene, surfaces), surfaces, new ModelLibrary(scene, () => Promise.reject(new Error("no models"))), () => null);
    await view.show({ board, props: [lantern, brazier] });
    expect(view.glows).toHaveLength(9);
    expect(view.glows[0]?.propId).toBe("brazier");
    expect(view.glows[0]?.light).not.toBeNull();
    expect(view.glows[0]?.at.y).toBeLessThan(1);
    expect(view.glows.filter((glow) => glow.light === null).length).toBeGreaterThan(0);
    await view.show({ board: shownBoard(), props: [lantern, brazier] });
    expect(view.glows).toHaveLength(0);
  });
});
