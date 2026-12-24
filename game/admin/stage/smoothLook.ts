import { BackgroundMaterial, Color3, Color4, DirectionalLight, HemisphericLight, Matrix, MeshBuilder, ShadowGenerator, Vector3 } from "@babylonjs/core";
import type { ArcRotateCamera, Material, Mesh, Scene } from "@babylonjs/core";
import type { StageDress, StageLook, StageLookFactory, Standing } from "./stageLook.ts";
import { BACKDROP } from "./stageLook.ts";

/** Size of the shadow map, in pixels. */
const SHADOW_MAP_SIZE = 1024;
const GROUND_SIZE = 40;
/** How light the ground is in shadow, from 0, black, to 1, as light as the rest of it. */
const SHADOW_LEVEL = 0.4;
/** Tells Babylon that what the lights do has changed. */
const LIGHTS_CHANGED = 1;

/** Makes what dresses a scene's meshes, for a camera: lights and materials of the game's own. */
export type StageDressFactory = (scene: Scene, camera: ArcRotateCamera) => StageDress & { dispose(): void };

/** Ordinary 3D: lit by a sky and a sun, with soft shadows, its meshes in their own materials or as `dress` has them. */
export const smoothLook = (dress?: StageDressFactory): StageLookFactory => (scene, camera) => new SmoothLook(scene, camera, dress);

class SmoothLook implements StageLook {
  private readonly scene: Scene;
  private readonly camera: ArcRotateCamera;
  private readonly shadows: ShadowGenerator;
  private readonly dress: ReturnType<StageDressFactory> | undefined;

  constructor(scene: Scene, camera: ArcRotateCamera, dress: StageDressFactory | undefined) {
    this.scene = scene;
    this.camera = camera;
    scene.clearColor = Color4.FromColor3(Color3.FromHexString(BACKDROP));
    const sky = new HemisphericLight("sky", new Vector3(0, 1, 0), scene);
    sky.intensity = 0.65;
    sky.groundColor = new Color3(0.25, 0.2, 0.18);
    const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, 0.7), scene);
    sun.position = new Vector3(5, 10, -7);
    sun.intensity = 2.2;
    this.shadows = new ShadowGenerator(SHADOW_MAP_SIZE, sun);
    this.shadows.useBlurExponentialShadowMap = true;
    const ground = MeshBuilder.CreateGround("ground", { width: GROUND_SIZE, height: GROUND_SIZE }, scene);
    // Drawn unlit, in the backdrop's colour, so that only the shadows on it show and there is no edge behind the figures.
    const material = new BackgroundMaterial("ground", scene);
    material.primaryColor = Color3.FromHexString(BACKDROP).toLinearSpace();
    material.useRGBColor = false;
    material.shadowLights = [sun];
    material.shadowLevel = SHADOW_LEVEL;
    ground.material = material;
    ground.receiveShadows = true;
    this.dress = dress?.(scene, camera);
  }

  body(mesh: Mesh): void {
    this.dress?.body(mesh);
  }

  held(mesh: Mesh): void {
    this.dress?.held(mesh);
  }

  scenery(mesh: Mesh, kind: string): void {
    this.dress?.scenery(mesh, kind);
  }

  surface(name: string): Material | null {
    return this.dress?.surface(name) ?? null;
  }

  show({ meshes, surfaces }: Standing): void {
    const map = this.shadows.getShadowMap();
    if (map) map.renderList = meshes.filter((mesh) => !surfaces.includes(mesh));
    // Materials decide whether they read the shadow map when they compile, so they must look again now there are casters.
    this.scene.markAllMaterialsAsDirty(LIGHTS_CHANGED);
  }

  draw(): void {
    this.scene.render();
  }

  spotOf(at: Vector3, width: number, height: number): { readonly x: number; readonly y: number } {
    return Vector3.Project(at, Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(width, height));
  }

  dispose(): void {
    this.dress?.dispose();
  }
}
