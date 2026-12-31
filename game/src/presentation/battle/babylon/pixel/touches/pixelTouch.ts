import type { Effect } from "@babylonjs/core";
import type { PixelCamera } from "../pixelCamera";
import type { PixelLight } from "../pixelLight";

/** Who looks at a picture, and what lights it. */
export interface Surroundings {
  readonly camera: PixelCamera;
  readonly light: PixelLight;
}

/** Some GLSL with the uniforms it reads, and what gives them for the next picture. */
export interface PixelGiven {
  /** Declares its uniforms and defines its functions. */
  readonly glsl: string;
  readonly uniforms: readonly string[];
  give(effect: Effect, around: Surroundings): void;
}

/**
 * Something laid over the finished picture, art pixel by art pixel, such as mist: its GLSL defines `void <name>(inout Shown here)`,
 * which changes the colour the pixel has by then. Whatever changes it does so in steps, broken by `checker`: pixel art has no smooth shades.
 */
export interface PixelTouch extends PixelGiven {
  readonly name: string;
  /** What its GLSL reads beside its own, which other touches may read too. */
  readonly needs: readonly PixelGiven[];
}

/** All that these touches read, with themselves, in the order it has to be defined in, each once. */
export function readBy(touches: readonly PixelTouch[]): readonly PixelGiven[] {
  return [...new Set([...touches.flatMap(({ needs }) => needs), ...touches])];
}
