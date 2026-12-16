import { ArcRotateCamera, Color3, Color4, DirectionalLight, HemisphericLight, Scene, Vector3 } from "@babylonjs/core";
import type { AbstractEngine } from "@babylonjs/core";

/** Where the camera looks from: angles in radians, distance in metres. */
const CAMERA_ALPHA = -Math.PI / 2.4;
const CAMERA_BETA = Math.PI / 3.4;
const CAMERA_DISTANCE = 26;
const NEAREST = 6;
const FURTHEST = 70;
const SKY = new Color4(0.07, 0.055, 0.045, 1);
const FOG = new Color3(0.07, 0.055, 0.045);
const FOG_START = 30;
const FOG_END = 90;
const SUN = new Vector3(-0.5, -1, 0.35);
const SUN_STRENGTH = 1.4;
const SKY_STRENGTH = 0.55;

/** The bench's scene: a camera over the crowd that the mouse turns and zooms, a low sun and a dim sky. */
export function benchView(engine: AbstractEngine, canvas: HTMLCanvasElement | null): Scene {
  const scene = new Scene(engine);
  scene.clearColor = SKY;
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = FOG;
  scene.fogStart = FOG_START;
  scene.fogEnd = FOG_END;
  const camera = new ArcRotateCamera("camera", CAMERA_ALPHA, CAMERA_BETA, CAMERA_DISTANCE, Vector3.Zero(), scene);
  camera.lowerRadiusLimit = NEAREST;
  camera.upperRadiusLimit = FURTHEST;
  camera.upperBetaLimit = Math.PI / 2.1;
  if (canvas) camera.attachControl(canvas, true);
  const sky = new HemisphericLight("sky", Vector3.Up(), scene);
  sky.intensity = SKY_STRENGTH;
  sky.groundColor = new Color3(0.2, 0.15, 0.12);
  const sun = new DirectionalLight("sun", SUN, scene);
  sun.intensity = SUN_STRENGTH;
  sun.diffuse = new Color3(1, 0.86, 0.7);
  return scene;
}
