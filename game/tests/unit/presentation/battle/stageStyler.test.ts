import { Mesh, NullEngine, PBRMaterial, Scene, ShaderStore, StandardMaterial, Texture, Vector3 } from "@babylonjs/core";
import "@babylonjs/core/Shaders/ShadersInclude/lightFragment";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ArtStyle } from "../../../../src/presentation/battle/babylon/artStyle";
import { AS_MADE, UNSTYLED } from "../../../../src/presentation/battle/babylon/artStyle";
import { LightStepsPlugin } from "../../../../src/presentation/battle/babylon/lightSteps";
import { StageStyler, surfaceOf } from "../../../../src/presentation/battle/babylon/stageStyler";

let engine: NullEngine;
let scene: Scene;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
});

afterEach(() => engine.dispose());

const STYLE: ArtStyle = { id: "inked", name: "Inked", picture: null, textures: { linen: "styles/inked/linen.jpg", iron: "styles/inked/iron.jpg" }, lightSteps: 3, outline: 0.02 };

/** A material as a model brings it: its texture repeated `repeats` times, with bumps. */
function textured(name: string, repeats = 1): PBRMaterial {
  const material = new PBRMaterial(name, scene);
  material.albedoTexture = new Texture("own/albedo.png", scene, { invertY: false });
  (material.albedoTexture as Texture).uScale = repeats;
  (material.albedoTexture as Texture).vScale = repeats;
  material.bumpTexture = new Texture("own/normal.png", scene);
  return material;
}

const url = (material: PBRMaterial) => (material.albedoTexture as Texture | null)?.url;
const steps = (material: PBRMaterial) => material.pluginManager?.getPlugin<LightStepsPlugin>("LightSteps")?.steps ?? 0;

describe("the stage styler", () => {
  it("dresses the surfaces a style names in its textures, mapped as their own, and puts them back for the look as made", () => {
    const linen = textured("baked linen", 4);
    const plaster = textured("textured plaster");
    const own = linen.albedoTexture;
    const styler = new StageStyler(scene);
    styler.refresh([]);
    styler.use(STYLE);
    expect(url(linen)).toBe("styles/inked/linen.jpg");
    expect((linen.albedoTexture as Texture).uScale).toBe(4);
    expect((linen.albedoTexture as Texture).invertY).toBe(false);
    expect(linen.bumpTexture).toBeNull();
    // A surface the style has no texture for keeps its own, bumps and all.
    expect(url(plaster)).toBe("own/albedo.png");
    expect(plaster.bumpTexture).not.toBeNull();
    styler.use(AS_MADE);
    expect(linen.albedoTexture).toBe(own);
    expect(linen.bumpTexture).not.toBeNull();
    styler.dispose();
  });

  it("styles materials made after the style was chosen, once the stage refreshes", () => {
    const styler = new StageStyler(scene);
    styler.use(STYLE);
    const linen = textured("baked linen");
    expect(url(linen)).toBe("own/albedo.png");
    styler.refresh([]);
    expect(url(linen)).toBe("styles/inked/linen.jpg");
    // Two materials repeating the texture alike share one copy of it.
    const more = textured("baked linen");
    styler.refresh([]);
    expect(more.albedoTexture).toBe(linen.albedoTexture);
  });

  it("leaves a plain-coloured surface plain: without texture coordinates of its own, it has nothing to map a texture by", () => {
    const iron = new PBRMaterial("iron", scene);
    const styler = new StageStyler(scene);
    styler.use(STYLE);
    styler.refresh([]);
    expect(iron.albedoTexture).toBeNull();
  });

  it("steps the light of every PBR material in the style's steps, and never adds steps to a look that has none", () => {
    const plain = new PBRMaterial("cloth", scene);
    const standard = new StandardMaterial("patch", scene);
    const styler = new StageStyler(scene);
    styler.refresh([]);
    expect(plain.pluginManager?.getPlugin("LightSteps") ?? null).toBeNull();
    styler.use(STYLE);
    expect(steps(plain)).toBe(3);
    expect(standard.pluginManager?.getPlugin("LightSteps") ?? null).toBeNull();
    styler.use(AS_MADE);
    expect(steps(plain)).toBe(0);
  });

  it("outlines what stands on the board, as wide in metres however the mesh is scaled, and takes the outline off again", () => {
    const fighter = new Mesh("fighter", scene);
    const shrunk = new Mesh("shrunk", scene);
    shrunk.scaling = new Vector3(0.5, 0.5, 0.5);
    const ground = new Mesh("ground", scene);
    const styler = new StageStyler(scene);
    styler.use(STYLE);
    styler.refresh([fighter, shrunk]);
    expect(fighter.renderOutline).toBe(true);
    expect(fighter.outlineWidth).toBeCloseTo(0.02);
    expect(shrunk.outlineWidth).toBeCloseTo(0.04);
    expect(ground.renderOutline).toBeFalsy();
    styler.use(AS_MADE);
    expect(fighter.renderOutline).toBe(false);
  });

  it("gives up the style's textures when it is done", () => {
    const linen = textured("baked linen");
    const styler = new StageStyler(scene);
    styler.refresh([]);
    styler.use(STYLE);
    const styled = linen.albedoTexture as Texture;
    styler.dispose();
    expect(styled.getInternalTexture()).toBeNull();
  });

  it("names a material's surface by the last word of its name", () => {
    expect(surfaceOf("textured ground road")).toBe("road");
    expect(surfaceOf("skin")).toBe("skin");
  });
});

describe("light in steps", () => {
  it("changes how each light adds up in the PBR shader, and only in the fragment shader", () => {
    const plugin = new LightStepsPlugin(new PBRMaterial("cloth", scene));
    expect(plugin.getCustomCode("vertex")).toBeNull();
    const code = plugin.getCustomCode("fragment") as Record<string, string>;
    const pattern = Object.keys(code).find((key) => key.startsWith("!")) as string;
    // The line it replaces must still be in Babylon's lights, or the steps would silently do nothing.
    const lights = ShaderStore.IncludesShadersStore["lightFragment"] as string;
    expect(new RegExp(pattern.slice(1)).test(lights)).toBe(true);
    expect(code[pattern]).toContain("steppedShare");
  });

  it("is on only while it has steps: the define, the uniform and its value follow", () => {
    const plugin = new LightStepsPlugin(new PBRMaterial("cloth", scene));
    const defines: Record<string, unknown> = {};
    plugin.prepareDefines(defines as never);
    expect(defines["LIGHT_STEPS"]).toBe(false);
    plugin.steps = 2;
    plugin.prepareDefines(defines as never);
    expect(defines["LIGHT_STEPS"]).toBe(true);
    expect(plugin.getUniforms().ubo.map((uniform) => uniform.name)).toEqual(["lightSteps"]);
    const set: [string, number][] = [];
    plugin.bindForSubMesh({ updateFloat: (name: string, value: number) => set.push([name, value]) } as never);
    expect(set).toEqual([["lightSteps", 2]]);
    plugin.steps = 0;
    plugin.bindForSubMesh({ updateFloat: () => set.push(["again", 0]) } as never);
    expect(set).toHaveLength(1);
    expect(plugin.getClassName()).toBe("LightStepsPlugin");
  });

  it("leaves a stage unstyled when no styling is given", () => {
    const styling = UNSTYLED(scene);
    const mesh = new Mesh("fighter", scene);
    styling.use(STYLE);
    styling.refresh([mesh]);
    styling.dispose();
    expect(mesh.renderOutline).toBeFalsy();
  });
});
