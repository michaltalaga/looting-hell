import { Color4, ColorCurves, DefaultRenderingPipeline, ImageProcessingConfiguration } from "@babylonjs/core";
import type { Camera, Scene } from "@babylonjs/core";

/** How the picture is graded, as in the scene test: film-like tone mapping, brighter, more contrast, dark corners. */
const EXPOSURE = 1.6;
const CONTRAST = 1.25;
const VIGNETTE_WEIGHT = 2.4;
/** Less colour overall, blue in the shadows, warm in the highlights: moonlight and firelight. */
const CURVES = {
  globalSaturation: -12,
  shadowsHue: 215,
  shadowsDensity: 35,
  shadowsSaturation: 30,
  highlightsHue: 32,
  highlightsDensity: 25,
  highlightsSaturation: 20,
} as const;
/** Bright parts (fire, sparks, the moon) bleed light round them: from this brightness, this strongly, this far. */
const BLOOM = { threshold: 0.8, weight: 0.4, kernel: 64, scale: 0.5 } as const;

/**
 * Grades the picture like a night scene. With `bloom`, a pass over the whole picture after drawing also makes bright
 * parts glow and smooths edges; without it, the grading happens as each thing is drawn, at no extra cost.
 * Returns what to dispose.
 */
export function gradeNight(scene: Scene, camera: Camera, bloom: boolean): { dispose(): void } {
  const grading = scene.imageProcessingConfiguration;
  grading.toneMappingEnabled = true;
  grading.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  grading.exposure = EXPOSURE;
  grading.contrast = CONTRAST;
  grading.vignetteEnabled = true;
  grading.vignetteWeight = VIGNETTE_WEIGHT;
  grading.vignetteColor = new Color4(0, 0, 0, 0);
  grading.colorCurvesEnabled = true;
  grading.colorCurves = Object.assign(new ColorCurves(), CURVES);
  if (!bloom) {
    grading.applyByPostProcess = false;
    return {
      dispose() {
        // No pass was added.
      },
    };
  }
  const pipeline = new DefaultRenderingPipeline("night grading", true, scene, [camera]);
  pipeline.imageProcessingEnabled = true;
  pipeline.fxaaEnabled = true;
  pipeline.bloomEnabled = true;
  pipeline.bloomThreshold = BLOOM.threshold;
  pipeline.bloomWeight = BLOOM.weight;
  pipeline.bloomKernel = BLOOM.kernel;
  pipeline.bloomScale = BLOOM.scale;
  return pipeline;
}
