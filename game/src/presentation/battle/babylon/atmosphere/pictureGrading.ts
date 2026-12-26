import { Color4, ColorCurves, DefaultRenderingPipeline, ImageProcessingConfiguration } from "@babylonjs/core";
import type { Camera, Scene } from "@babylonjs/core";
import { inSquares } from "./inSquares";

/** How a picture is graded: film-like tone mapping, how bright, how much contrast, how dark its corners, the tint of its shadows and highlights, and how many page pixels wide the squares are that it is drawn in, if it is. */
export interface Grade {
  readonly exposure: number;
  readonly contrast: number;
  readonly vignette: number;
  readonly squares?: number;
  readonly curves: Readonly<Partial<Record<"globalSaturation" | "shadowsHue" | "shadowsDensity" | "shadowsSaturation" | "highlightsHue" | "highlightsDensity" | "highlightsSaturation", number>>>;
}

/** Daylight over a board in hell: bright and full of colour, the shadows warmed by the fires below. */
export const HELL_GRADE: Grade = {
  exposure: 1.65,
  contrast: 1.12,
  vignette: 1.2,
  curves: { shadowsHue: 12, shadowsDensity: 14, shadowsSaturation: 6, highlightsHue: 38, highlightsDensity: 6, highlightsSaturation: 4 },
};
/** Dusk over the same board: little colour but the fires', cold shadows, dark corners. */
export const GRIM_GRADE: Grade = {
  exposure: 2.05,
  contrast: 1.25,
  vignette: 2.4,
  curves: { globalSaturation: -25, shadowsHue: 215, shadowsDensity: 20, shadowsSaturation: 6, highlightsHue: 30, highlightsDensity: 20, highlightsSaturation: 15 },
};
/** Bright parts (fire, sparks, the moon) bleed light round them: from this brightness, this strongly, this far. */
const BLOOM = { threshold: 0.8, weight: 0.4, kernel: 64, scale: 0.5 } as const;

/**
 * Grades the picture. With `bloom`, a pass over the whole picture after drawing also makes bright
 * parts glow and smooths edges; without it, the grading happens as each thing is drawn, at no extra cost.
 * Returns what to dispose.
 */
export function gradePicture(scene: Scene, camera: Camera, grade: Grade, bloom: boolean): { dispose(): void } {
  const grading = scene.imageProcessingConfiguration;
  grading.toneMappingEnabled = true;
  grading.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  grading.exposure = grade.exposure;
  grading.contrast = grade.contrast;
  grading.vignetteEnabled = true;
  grading.vignetteWeight = grade.vignette;
  grading.vignetteColor = new Color4(0, 0, 0, 0);
  grading.colorCurvesEnabled = true;
  grading.colorCurves = Object.assign(new ColorCurves(), grade.curves);
  const passes = bloom ? [glowing(scene, camera)] : [];
  if (!bloom) grading.applyByPostProcess = false;
  if (grade.squares) passes.push(inSquares(camera, grade.squares));
  return {
    dispose() {
      for (const pass of passes) pass.dispose();
    },
  };
}

/** The pass that makes bright parts glow and smooths edges. */
function glowing(scene: Scene, camera: Camera): { dispose(): void } {
  const pipeline = new DefaultRenderingPipeline("grading", true, scene, [camera]);
  pipeline.imageProcessingEnabled = true;
  pipeline.fxaaEnabled = true;
  pipeline.bloomEnabled = true;
  pipeline.bloomThreshold = BLOOM.threshold;
  pipeline.bloomWeight = BLOOM.weight;
  pipeline.bloomKernel = BLOOM.kernel;
  pipeline.bloomScale = BLOOM.scale;
  return pipeline;
}
